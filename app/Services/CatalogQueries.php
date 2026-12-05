<?php

namespace App\Services;

use App\Enums\CatalogKind;
use App\Enums\MembershipRole;
use App\Enums\RevisionStatus;
use App\Models\AuditLog;
use App\Models\Barangay;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Gate;

class CatalogQueries
{
    public function __construct(private OrganizationContext $context, private GovernmentScope $government) {}

    /** @return Builder<CatalogListing> */
    public function moderation(): Builder
    {
        Gate::authorize('moderate', CatalogListing::class);

        $query = CatalogListing::query();
        if ($this->government->canReview()) {
            $query->whereIn('lgu_id', $this->government->lgus()->select('id'));
        } else {
            $query->where('lgu_id', $this->context->membership()?->organization->lgu_id);
        }
        if ($this->context->portal() !== null) {
            $query->where(fn ($kinds) => $kinds->where('kind', CatalogKind::Attraction)
                ->when($this->context->membership()?->role === MembershipRole::LguAdmin, fn ($kinds) => $kinds
                    ->orWhere(fn (Builder $enterprise) => $enterprise->where('kind', CatalogKind::Enterprise)->whereHas('organization.enterpriseApplication'))));
        }

        return $query->whereHas('organization', fn ($q) => $q->available())
            ->where(fn ($q) => $q->whereHas('latestRevision', fn ($r) => $r->where('status', RevisionStatus::Submitted))->orWhereNotNull('published_revision_id'));
    }

    /** @return array<string,mixed> */
    public function formOptions(CatalogKind $kind): array
    {
        $organization = $this->context->membership()?->organization;
        $lgu = $kind === CatalogKind::Attraction ? $organization?->lgu : null;

        return [
            'categories' => CatalogCategory::query()->where('kind', $kind)->where('is_active', true)->orderBy('name')->get(['id', 'name', 'slug']),
            'activityOptions' => $kind === CatalogKind::Attraction ? TouristRecommendations::ACTIVITIES : [],
            'canPublish' => $kind === CatalogKind::Attraction && Gate::allows('publishAttractions', CatalogListing::class),
            'barangays' => Barangay::query()->where('lgu_id', $organization->lgu_id ?? 0)->orderBy('name')->get(['id', 'name']),
            'locationLgu' => $lgu ? LguMapLocations::forLgu($lgu) : null,
        ];
    }

    /** @return array<string,mixed> */
    public function detail(CatalogListing $listing, bool $review = false, ?User $actor = null, ?string $photoRoute = null): array
    {
        $listing->load(['latestRevision', 'publishedRevision', 'organization', 'lgu:id,name,featured_attraction_id']);
        $revision = $review && $listing->latestRevision?->status !== RevisionStatus::Submitted ? $listing->publishedRevision : $listing->latestRevision;
        abort_if($revision === null, 404);
        $media = CatalogMedia::query()->where('listing_id', $listing->id)->whereIn('id', $revision->data['media_ids'] ?? [])->get();
        if ($photoRoute !== null) {
            $media->each(fn (CatalogMedia $photo) => $photo->setAttribute('url', route($photoRoute, $photo, absolute: false)));
        }
        $history = $listing->revisions()->when($review, fn ($q) => $q->where('status', '!=', RevisionStatus::Draft))
            ->orderByDesc('version')->limit(50)->get(['id', 'version', 'status', 'created_at', 'submitted_at', 'reviewed_at', 'review_notes']);
        $gate = Gate::forUser($actor ?? request()->user());

        // Reviewer responses never serialize an enterprise's unsubmitted latest draft.
        return ['listing' => ['id' => $listing->id, 'kind' => $listing->kind, 'slug' => $listing->slug, 'organization' => $listing->organization->only(['id', 'name']),
            'lgu' => $listing->lgu->only(['id', 'name']), 'published_revision_id' => $listing->published_revision_id,
            'featured' => $listing->lgu->featured_attraction_id === $listing->id],
            'revision' => $revision, 'media' => $media, 'history' => $history, 'reviewMode' => $review,
            'events' => AuditLog::query()->where('subject_type', $listing->getMorphClass())->where('subject_id', $listing->id)
                ->when($review, fn ($q) => $q->whereIn('action', ['catalog.submitted', 'catalog.approved', 'catalog.published', 'catalog.rejected', 'catalog.withdrawn']))
                ->orderByDesc('id')->limit(40)->get(['id', 'action', 'created_at']),
            'permissions' => ['edit' => ! $review && $gate->allows('update', $listing) && $revision->status !== RevisionStatus::Submitted,
                'publish' => ! $review && $gate->allows('publish', $listing),
                'feature' => ! $review && $listing->published_revision_id !== null && $gate->allows('managePublicAttraction', $listing),
                'delete' => ! $review && $gate->allows('delete', $listing), 'review' => $review && $gate->allows('review', $listing),
                'withdraw' => $gate->allows('withdraw', $listing)]];
    }

    public function publicListing(CatalogKind $kind, string $slug): CatalogListing
    {
        return CatalogListing::query()->publicApproved()->where('kind', $kind)
            ->with(['publishedRevision', 'publishedMedia', 'lgu'])->where('slug', $slug)->firstOrFail();
    }

    /**
     * @param  array<string,mixed>  $filters
     * @return Builder<CatalogListing>
     */
    public function publicQuery(?CatalogKind $kind, array $filters, bool $mappedOnly = false): Builder
    {
        return CatalogListing::query()->publicApproved()->when($kind !== null, fn ($q) => $q->where('kind', $kind))
            ->with(['publishedRevision', 'publishedMedia', 'lgu:id,name,psgc_code', 'organization:id,name'])
            ->when(! empty($filters['lgu_id']), fn ($q) => $q->where('lgu_id', $filters['lgu_id']))
            ->when(! empty($filters['province_id']), fn ($q) => $q->whereHas('lgu', fn ($lgu) => $lgu->where('province_id', $filters['province_id'])))
            ->when(! empty($filters['region_id']), fn ($q) => $q->whereHas('lgu.province', fn ($province) => $province->where('region_id', $filters['region_id'])))
            ->whereHas('publishedRevision', function ($query) use ($filters, $mappedOnly) {
                if (($filters['search'] ?? '') !== '') {
                    $term = '%'.$filters['search'].'%';
                    $query->where(fn ($search) => $search->where('title', 'ilike', $term)
                        ->orWhere('data->description', 'ilike', $term)
                        ->orWhere('data->barangay_name', 'ilike', $term)
                        ->orWhere('data->category->name', 'ilike', $term)
                        ->orWhereHas('listing.lgu', fn ($lgu) => $lgu->where('name', 'ilike', $term)));
                }
                $query->when(! empty($filters['category']), fn ($q) => $q->whereHas('category', fn ($c) => $c->where('slug', $filters['category'])));
                $query->when(! empty($filters['categories']), fn ($q) => $q->whereHas('category', fn ($c) => $c->whereIn('slug', $filters['categories'])));
                $query->when($mappedOnly, fn ($q) => $q->whereNotNull('latitude')->whereNotNull('longitude'));
                if (! empty($filters['bbox'])) {
                    [$west, $south, $east, $north] = array_map('floatval', explode(',', $filters['bbox']));
                    $query->whereNotNull('latitude')->whereNotNull('longitude')
                        ->whereRaw('point(longitude::double precision, latitude::double precision) <@ box(point(?, ?), point(?, ?))', [$west, $south, $east, $north]);
                }
            })->orderBy('id');
    }
}
