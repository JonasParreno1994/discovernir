<?php

namespace App\Services;

use App\Concerns\CatalogValidationRules;
use App\Enums\CatalogKind;
use App\Enums\RevisionStatus;
use App\Models\Barangay;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CatalogWriter
{
    use CatalogValidationRules;

    public function __construct(private OrganizationContext $context, private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function save(User $actor, CatalogKind $kind, array $data, ?CatalogListing $listing = null): CatalogListing
    {
        try {
            return DB::transaction(function () use ($actor, $kind, $data, $listing) {
                $created = $listing === null;
                if ($listing) {
                    $listing = $this->locked($listing);
                    Gate::forUser($actor)->authorize('update', $listing);
                    $this->assertToken($listing, $data);
                    $this->assertEditable($listing);
                } else {
                    Gate::forUser($actor)->authorize('create', [CatalogListing::class, $kind]);
                }
                $membership = $this->context->membership();
                $lguId = $membership->organization->lgu_id;
                // Serialize duplicate-name reservations within an LGU; the unique index is the final guard.
                DB::select('SELECT pg_advisory_xact_lock(1886303, ?)', [$lguId]);
                $normalized = self::normalizedTitle($data['title']);
                if (CatalogListing::query()->where('lgu_id', $lguId)->where('kind', $kind)->where(fn ($q) => $q->where('normalized_name', $normalized)->orWhereHas('publishedRevision', fn ($revision) => $revision->where('normalized_title', $normalized)))
                    ->when($listing, fn ($q) => $q->whereKeyNot($listing->id))->exists()) {
                    throw ValidationException::withMessages(['title' => 'A listing with this name already exists in this LGU. Ask your office to check for a duplicate.']);
                }
                if (! $listing) {
                    $listing = CatalogListing::query()->create(['organization_id' => $membership->organization_id, 'lgu_id' => $lguId,
                        'kind' => $kind, 'slug' => (mb_substr(Str::slug($data['title']), 0, 180) ?: 'listing').'-'.Str::lower((string) Str::ulid()), 'normalized_name' => $normalized]);
                }
                $previous = $listing->latestRevision;
                $payload = Arr::except($data, ['revision_id', 'lock_version', 'registration_reference']);
                if ($kind === CatalogKind::Attraction) {
                    $payload['activities'] = $data['activities'] ?? $previous?->data['activities'] ?? [];
                }
                $category = CatalogCategory::query()->whereKey($data['category_id'])->where('kind', $kind)->where('is_active', true)->sharedLock()->first();
                if (! $category) {
                    throw ValidationException::withMessages(['category_id' => 'Choose an available category.']);
                }
                $payload['category'] = ['id' => $category->id, 'name' => $category->name, 'slug' => $category->slug];
                $payload['barangay_name'] = empty($data['barangay_id']) ? null : Barangay::query()->whereKey($data['barangay_id'])->firstOrFail()->name;
                $payload['media_ids'] = $previous?->data['media_ids'] ?? [];
                $payload['rates'] = array_map(fn ($rate) => [...$rate, 'amount' => $this->decimalAmount($rate['amount'])], $payload['rates']);
                foreach (['room_count', 'guest_capacity'] as $field) {
                    if (isset($payload[$field])) {
                        $payload[$field] = (int) $payload[$field];
                    }
                }
                $attributes = ['title' => trim($data['title']), 'normalized_title' => $normalized, 'category_id' => $category->id, 'latitude' => $data['latitude'] ?? null,
                    'longitude' => $data['longitude'] ?? null, 'data' => $payload, 'registration_reference' => $data['registration_reference'] ?? null];
                if ($previous?->status === RevisionStatus::Draft) {
                    $revision = $previous;
                    $revision->update([...$attributes, 'contributor_ids' => array_values(array_unique([...$revision->contributor_ids, $actor->id])), 'lock_version' => $revision->lock_version + 1]);
                } else {
                    $revision = $listing->revisions()->create([...$attributes, 'version' => ((int) $listing->revisions()->max('version')) + 1,
                        'status' => RevisionStatus::Draft, 'created_by' => $actor->id, 'contributor_ids' => [$actor->id]]);
                }
                $listing->update(['normalized_name' => $normalized, 'latest_revision_id' => $revision->id]);
                $this->audit->record($actor, $created ? 'catalog.created' : 'catalog.draft_saved', $listing, $listing->organization_id,
                    ['revision_id' => $revision->id, 'version' => $revision->version, 'lock_version' => $revision->lock_version, 'kind' => $kind->value]);

                return $listing->refresh();
            });
        } catch (UniqueConstraintViolationException $exception) {
            throw ValidationException::withMessages(['title' => 'This listing conflicts with an existing record. Refresh and check for a duplicate.']);
        }
    }

    public static function normalizedTitle(string $title): string
    {
        $canonical = \Normalizer::normalize($title, \Normalizer::FORM_KC);

        return hash('sha256', mb_convert_case(Str::squish($canonical === false ? $title : $canonical), MB_CASE_FOLD, 'UTF-8'));
    }

    private function decimalAmount(string|int|float $amount): string
    {
        $number = (string) $amount;
        if (! is_numeric($number)) {
            throw ValidationException::withMessages(['rates' => 'Use a decimal fee amount.']);
        }

        return bcadd($number, '0', 2);
    }

    public function locked(CatalogListing $listing): CatalogListing
    {
        return CatalogListing::query()->lockForUpdate()->findOrFail($listing->id);
    }

    /** @param array<string,mixed> $data */
    public function assertToken(CatalogListing $listing, array $data): void
    {
        if ((int) ($data['revision_id'] ?? 0) !== $listing->latest_revision_id || (int) ($data['lock_version'] ?? 0) !== $listing->latestRevision?->lock_version) {
            throw ValidationException::withMessages(['revision_id' => 'This listing changed. Reload it before continuing.']);
        }
    }

    public function assertEditable(CatalogListing $listing): void
    {
        if ($listing->latestRevision?->status === RevisionStatus::Submitted) {
            throw ValidationException::withMessages(['revision_id' => 'The submitted revision is locked until a reviewer decides.']);
        }
    }

    public function validateForSubmission(CatalogListing $listing): void
    {
        $revision = $listing->latestRevision;
        $data = Arr::except($revision->data, ['media_ids', 'category', 'barangay_name', 'publication_consent']);
        if ($listing->kind === CatalogKind::Enterprise) {
            $data['registration_reference'] = $revision->registration_reference;
        }
        Validator::make($data, $this->listingRules($listing->kind))->validate();
    }
}
