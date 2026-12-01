<?php

namespace App\Services;

use App\Enums\CatalogKind;
use App\Enums\RevisionStatus;
use App\Http\Requests\Catalog\StoreMediaRequest;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Models\CatalogRevision;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class CatalogPhotos
{
    public function __construct(private CatalogWriter $writer, private CatalogWorkflow $workflow, private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function createListing(User $actor, CatalogKind $kind, array $data): CatalogListing
    {
        $uploads = Arr::pull($data, 'photos', []);
        $publish = (bool) Arr::pull($data, 'publish_now', false);
        $feature = (bool) Arr::pull($data, 'feature_on_landing', false);
        $consent = Arr::pull($data, 'publication_consent');
        $paths = [];

        try {
            return DB::transaction(function () use ($actor, $kind, $data, $uploads, $publish, $feature, $consent, &$paths) {
                $listing = $this->writer->save($actor, $kind, $data);
                $revision = $this->draft($listing);
                foreach ($uploads as $index => $upload) {
                    try {
                        $this->attach($actor, $listing, $revision, $upload, $paths);
                    } catch (ValidationException $exception) {
                        throw ValidationException::withMessages(Arr::prependKeysWith($exception->errors(), 'photos.'.$index.'.'));
                    }
                }
                if ($publish) {
                    $this->workflow->submit($actor, $listing, [
                        'revision_id' => $revision->id,
                        'lock_version' => $revision->lock_version,
                        'publish_now' => true,
                        'feature_on_landing' => $feature,
                        'publication_consent' => $consent,
                    ]);
                    $listing->refresh();
                }

                return $listing;
            });
        } catch (Throwable $exception) {
            if ($paths !== []) {
                Storage::disk('catalog')->delete($paths);
            }
            throw $exception;
        }
    }

    /** @param array<string,mixed> $data */
    public function store(User $actor, CatalogListing $listing, array $data): void
    {
        Validator::make($data, StoreMediaRequest::photoRules($listing->kind))->validate();
        $paths = [];

        try {
            DB::transaction(function () use ($actor, $listing, $data, &$paths) {
                $listing = $this->writer->locked($listing);
                Gate::forUser($actor)->authorize('update', $listing);
                $this->writer->assertToken($listing, $data);
                $this->attach($actor, $listing, $this->draft($listing), $data, $paths);
            });
        } catch (Throwable $exception) {
            if ($paths !== []) {
                Storage::disk('catalog')->delete($paths);
            }
            throw $exception;
        }
    }

    /**
     * @param  array<string,mixed>  $data
     * @param  list<string>  $paths
     */
    private function attach(User $actor, CatalogListing $listing, CatalogRevision $revision, array $data, array &$paths): void
    {
        $ids = $revision->data['media_ids'] ?? [];
        if (count($ids) >= 10) {
            throw ValidationException::withMessages(['photo' => 'A revision may contain at most 10 photos.']);
        }
        if (! extension_loaded('gd')) {
            throw ValidationException::withMessages(['photo' => 'Image processing is unavailable. Ask the operator to enable PHP GD.']);
        }
        /** @var UploadedFile $photo */
        $photo = $data['photo'];
        try {
            $image = imagecreatefromstring($photo->getContent());
        } catch (\ErrorException|\ValueError $exception) {
            throw ValidationException::withMessages(['photo' => 'The photo could not be decoded.']);
        }
        if ($image === false) {
            throw ValidationException::withMessages(['photo' => 'The photo could not be decoded.']);
        }
        $width = imagesx($image);
        $height = imagesy($image);
        $scale = min(1, 2400 / max($width, $height));
        $canvas = imagecreatetruecolor(max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)));
        if ($canvas === false) {
            throw ValidationException::withMessages(['photo' => 'The photo could not be processed.']);
        }
        $white = imagecolorallocate($canvas, 255, 255, 255);
        if ($white === false) {
            throw ValidationException::withMessages(['photo' => 'The photo could not be processed.']);
        }
        imagefill($canvas, 0, 0, $white);
        imagecopyresampled($canvas, $image, 0, 0, 0, 0, imagesx($canvas), imagesy($canvas), $width, $height);
        ob_start();
        try {
            $encoded = imagejpeg($canvas, null, 85);
            $bytes = ob_get_contents();
        } finally {
            ob_end_clean();
        }
        if (! $encoded || ! is_string($bytes) || $bytes === '') {
            throw ValidationException::withMessages(['photo' => 'The photo could not be processed.']);
        }
        $path = 'listings/'.$listing->id.'/'.Str::uuid().'.jpg';
        $paths[] = $path;
        if (! Storage::disk('catalog')->put($path, $bytes)) {
            throw ValidationException::withMessages(['photo' => 'The photo could not be stored. Try again.']);
        }
        $media = $listing->media()->create([
            'alt_text' => ($data['alt_text'] ?? '') === '' ? $revision->title : $data['alt_text'],
            'credit' => $data['credit'] ?? '', 'license' => $data['license'] ?? '', 'source_url' => $data['source_url'] ?? null,
            'path' => $path, 'width' => imagesx($canvas), 'height' => imagesy($canvas), 'bytes' => strlen($bytes), 'uploaded_by' => $actor->id]);
        $revision->update(['contributor_ids' => array_values(array_unique([...$revision->contributor_ids, $actor->id])), 'data' => [...$revision->data, 'media_ids' => [...$ids, $media->id]], 'lock_version' => $revision->lock_version + 1]);
        $this->audit->record($actor, 'catalog.photo_added', $listing, $listing->organization_id, ['media_id' => $media->id, 'revision_id' => $revision->id]);
    }

    /** @param array<string,mixed> $data */
    public function remove(User $actor, CatalogListing $listing, CatalogMedia $media, array $data): void
    {
        DB::transaction(function () use ($actor, $listing, $media, $data) {
            $listing = $this->writer->locked($listing);
            Gate::forUser($actor)->authorize('update', $listing);
            abort_unless($media->listing_id === $listing->id, 404);
            $this->writer->assertToken($listing, $data);
            $revision = $this->draft($listing);
            $ids = array_values(array_diff($revision->data['media_ids'] ?? [], [$media->id]));
            $revision->update(['contributor_ids' => array_values(array_unique([...$revision->contributor_ids, $actor->id])), 'data' => [...$revision->data, 'media_ids' => $ids], 'lock_version' => $revision->lock_version + 1]);
            $this->audit->record($actor, 'catalog.photo_removed', $listing, $listing->organization_id, ['media_id' => $media->id, 'revision_id' => $revision->id]);
            // Historical approved revisions retain their immutable photos until the listing is archived.
            if (! $listing->revisions()->whereJsonContains('data->media_ids', $media->id)->exists()) {
                $media->delete();
                DB::afterCommit(fn () => Storage::disk('catalog')->delete($media->path));
            }
        });
    }

    private function draft(CatalogListing $listing): CatalogRevision
    {
        if ($listing->latestRevision?->status !== RevisionStatus::Draft) {
            throw ValidationException::withMessages(['photo' => 'Save a draft before changing photos.']);
        }

        return $listing->latestRevision;
    }
}
