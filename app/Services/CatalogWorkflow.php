<?php

namespace App\Services;

use App\Enums\RevisionStatus;
use App\Models\CatalogListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class CatalogWorkflow
{
    public function __construct(private CatalogWriter $writer, private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function submit(User $actor, CatalogListing $listing, array $data): void
    {
        DB::transaction(function () use ($actor, $listing, $data) {
            $listing = $this->writer->locked($listing);
            Gate::forUser($actor)->authorize('update', $listing);
            $this->writer->assertToken($listing, $data);
            if ($listing->latestRevision?->status !== RevisionStatus::Draft) {
                throw ValidationException::withMessages(['revision_id' => 'Save a draft before submitting.']);
            }
            $this->writer->validateForSubmission($listing);
            $revision = $listing->latestRevision;
            $revision->update(['status' => RevisionStatus::Submitted, 'submitted_by' => $actor->id, 'submitted_at' => now(),
                'data' => [...$revision->data, 'publication_consent' => true], 'lock_version' => $revision->lock_version + 1]);
            $this->event($actor, 'submitted', $listing);
        });
    }

    /** @param array<string,mixed> $data */
    public function review(User $actor, CatalogListing $listing, array $data): void
    {
        DB::transaction(function () use ($actor, $listing, $data) {
            $listing = $this->writer->locked($listing);
            Gate::forUser($actor)->authorize('review', $listing);
            $this->writer->assertToken($listing, $data);
            $revision = $listing->latestRevision;
            $approved = $data['decision'] === 'approve';
            if ($approved && (! $revision->category->is_active || ! ($revision->data['publication_consent'] ?? false))) {
                throw ValidationException::withMessages(['decision' => 'The category must be active and publication consent recorded.']);
            }
            $revision->update(['status' => $approved ? RevisionStatus::Approved : RevisionStatus::Rejected,
                'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_notes' => $data['reason'], 'lock_version' => $revision->lock_version + 1]);
            if ($approved) {
                $listing->update(['published_revision_id' => $revision->id]);
            }
            $this->event($actor, $approved ? 'approved' : 'rejected', $listing);
        });
    }

    /** @param array<string,mixed> $data */
    public function withdraw(User $actor, CatalogListing $listing, array $data): void
    {
        DB::transaction(function () use ($actor, $listing, $data) {
            $listing = $this->writer->locked($listing);
            Gate::forUser($actor)->authorize('withdraw', $listing);
            if ($listing->published_revision_id !== (int) $data['published_revision_id']) {
                throw ValidationException::withMessages(['published_revision_id' => 'The published revision changed. Reload it.']);
            }
            $publishedId = $listing->published_revision_id;
            $listing->update(['published_revision_id' => null]);
            $this->audit->record($actor, 'catalog.withdrawn', $listing, $listing->organization_id,
                ['revision_id' => $publishedId, 'reason' => $data['reason']]);
        });
    }

    /** @param array<string,mixed> $data */
    public function delete(User $actor, CatalogListing $listing, array $data): void
    {
        DB::transaction(function () use ($actor, $listing, $data) {
            $listing = $this->writer->locked($listing);
            Gate::forUser($actor)->authorize('delete', $listing);
            $this->writer->assertToken($listing, $data);
            $paths = $listing->media()->pluck('path')->all();
            $listing->update(['published_revision_id' => null]);
            $listing->delete();
            $this->audit->record($actor, 'catalog.deleted', $listing, $listing->organization_id, ['reason' => $data['reason']]);
            DB::afterCommit(fn () => Storage::disk('catalog')->delete($paths));
        });
    }

    private function event(User $actor, string $action, CatalogListing $listing): void
    {
        $this->audit->record($actor, 'catalog.'.$action, $listing, $listing->organization_id,
            ['revision_id' => $listing->latest_revision_id, 'version' => $listing->latestRevision?->version]);
    }
}
