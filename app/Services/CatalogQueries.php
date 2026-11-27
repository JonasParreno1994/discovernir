<?php

namespace App\Services;

use App\Enums\CatalogKind;
use App\Enums\RevisionStatus;
use App\Models\AuditLog;
use App\Models\Barangay;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Gate;

class CatalogQueries
{
    public function __construct(private OrganizationContext $context, private GovernmentScope $government) {}

    /** @return Builder<CatalogListing> */
    public function moderation(): Builder
    {
        Gate::authorize('moderate', CatalogListing::class);

        return CatalogListing::query()->when($this->government->canReview(),
            fn ($query) => $query->whereIn('lgu_id', $this->government->lgus()->select('id')),
            fn ($query) => $query->where('lgu_id', $this->context->membership()?->organization->lgu_id))
            ->when($this->context->portal() !== null, fn ($query) => $query->where('kind', CatalogKind::Attraction))
            ->whereHas('organization', fn ($q) => $q->available())
            ->where(fn ($q) => $q->whereHas('latestRevision', fn ($r) => $r->where('status', RevisionStatus::Submitted))->orWhereNotNull('published_revision_id'));
    }

    /** @return array<string,mixed> */
    public function formOptions(CatalogKind $kind): array
    {
        return ['categories' => CatalogCategory::query()->where('kind', $kind)->where('is_active', true)->orderBy('name')->get(['id', 'name', 'slug']),
            'barangays' => Barangay::query()->where('lgu_id', $this->context->membership()?->organization->lgu_id ?? 0)->orderBy('name')->get(['id', 'name'])];
    }

    /** @return array<string,mixed> */
    public function detail(CatalogListing $listing, bool $review = false): array
    {
        $listing->load(['latestRevision', 'publishedRevision', 'organization', 'lgu:id,name']);
        $revision = $review && $listing->latestRevision?->status !== RevisionStatus::Submitted ? $listing->publishedRevision : $listing->latestRevision;
        abort_if($revision === null, 404);
        $media = CatalogMedia::query()->where('listing_id', $listing->id)->whereIn('id', $revision->data['media_ids'] ?? [])->get();
        $history = $listing->revisions()->when($review, fn ($q) => $q->where('status', '!=', RevisionStatus::Draft))
            ->orderByDesc('version')->limit(50)->get(['id', 'version', 'status', 'created_at', 'submitted_at', 'reviewed_at', 'review_notes']);

        // Reviewer responses never serialize an enterprise's unsubmitted latest draft.
        return ['listing' => ['id' => $listing->id, 'kind' => $listing->kind, 'slug' => $listing->slug, 'organization' => $listing->organization->only(['id', 'name']),
            'lgu' => $listing->lgu, 'published_revision_id' => $listing->published_revision_id],
            'revision' => $revision, 'media' => $media, 'history' => $history, 'reviewMode' => $review,
            'events' => AuditLog::query()->where('subject_type', $listing->getMorphClass())->where('subject_id', $listing->id)
                ->when($review, fn ($q) => $q->whereIn('action', ['catalog.submitted', 'catalog.approved', 'catalog.rejected', 'catalog.withdrawn']))
                ->orderByDesc('id')->limit(40)->get(['id', 'action', 'created_at']),
            'permissions' => ['edit' => ! $review && Gate::allows('update', $listing) && $revision->status !== RevisionStatus::Submitted,
                'delete' => ! $review && Gate::allows('delete', $listing), 'review' => $review && Gate::allows('review', $listing),
                'withdraw' => Gate::allows('withdraw', $listing)]];
    }

    /**
     * @param  array<string,mixed>  $filters
     * @return Builder<CatalogListing>
     */
    public function publicQuery(CatalogKind $kind, array $filters): Builder
    {
        return CatalogListing::query()->publicApproved()->where('kind', $kind)
            ->with(['publishedRevision', 'publishedMedia', 'lgu:id,name,psgc_code', 'organization:id,name'])
            ->when(! empty($filters['lgu_id']), fn ($q) => $q->where('lgu_id', $filters['lgu_id']))
            ->whereHas('publishedRevision', function ($query) use ($filters) {
                $query->when(! empty($filters['search']), fn ($q) => $q->where(fn ($search) => $search->where('title', 'ilike', '%'.$filters['search'].'%')->orWhere('data->description', 'ilike', '%'.$filters['search'].'%')));
                $query->when(! empty($filters['category']), fn ($q) => $q->whereHas('category', fn ($c) => $c->where('slug', $filters['category'])));
                if (! empty($filters['bbox'])) {
                    [$west, $south, $east, $north] = array_map('floatval', explode(',', $filters['bbox']));
                    $query->whereNotNull('latitude')->whereNotNull('longitude')
                        ->whereRaw('point(longitude::double precision, latitude::double precision) <@ box(point(?, ?), point(?, ?))', [$west, $south, $east, $north]);
                }
            })->orderBy('id');
    }
}
