<?php

namespace App\Models;

use App\Enums\CatalogKind;
use App\Enums\EnterpriseApplicationStatus;
use App\Enums\VerificationStatus;
use App\Services\OrganizationContext;
use Database\Factories\CatalogListingFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property-read CatalogRevision|null $latestRevision
 * @property-read CatalogRevision|null $publishedRevision
 * @property CatalogKind $kind
 * @property int|null $latest_revision_id
 * @property int|null $published_revision_id
 */
class CatalogListing extends Model
{
    /** @use HasFactory<CatalogListingFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = ['organization_id', 'lgu_id', 'kind', 'slug', 'normalized_name', 'latest_revision_id', 'published_revision_id'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['kind' => CatalogKind::class];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Lgu, $this> */
    public function lgu(): BelongsTo
    {
        return $this->belongsTo(Lgu::class);
    }

    /** @return BelongsTo<CatalogRevision, $this> */
    public function latestRevision(): BelongsTo
    {
        return $this->belongsTo(CatalogRevision::class, 'latest_revision_id');
    }

    /** @return BelongsTo<CatalogRevision, $this> */
    public function publishedRevision(): BelongsTo
    {
        return $this->belongsTo(CatalogRevision::class, 'published_revision_id');
    }

    /** @return HasMany<CatalogRevision, $this> */
    public function revisions(): HasMany
    {
        return $this->hasMany(CatalogRevision::class, 'listing_id');
    }

    /** @return HasMany<CatalogMedia, $this> */
    public function media(): HasMany
    {
        return $this->hasMany(CatalogMedia::class, 'listing_id');
    }

    /** @return HasMany<CatalogMedia, $this> */
    public function publishedMedia(): HasMany
    {
        return $this->hasMany(CatalogMedia::class, 'listing_id')->whereExists(function (\Illuminate\Database\Query\Builder $query) {
            $query->selectRaw('1')->from('catalog_listings as published_listing')
                ->join('catalog_revisions as published_revision', 'published_revision.id', '=', 'published_listing.published_revision_id')
                ->whereColumn('published_listing.id', 'catalog_media.listing_id')
                ->whereRaw("(published_revision.data->'media_ids') @> jsonb_build_array(catalog_media.id)");
        });
    }

    /** @param Builder<CatalogListing> $query */
    public function scopeForContext(Builder $query, OrganizationContext $context): void
    {
        $membership = $context->membership();
        $query->where('organization_id', $membership === null ? 0 : $membership->organization_id);
    }

    /** @param Builder<CatalogListing> $query */
    public function scopePublicApproved(Builder $query): void
    {
        $query->whereNotNull('published_revision_id')->whereHas('publishedRevision', fn ($q) => $q->where('status', 'approved'))
            ->whereHas('organization', fn ($q) => $q->available())
            ->whereDoesntHave('linkedRegistration', fn ($q) => $q->where('status', '!=', EnterpriseApplicationStatus::Approved));
    }

    /** @return HasOne<EnterpriseApplication, $this> */
    public function linkedRegistration(): HasOne
    {
        return $this->hasOne(EnterpriseApplication::class, 'directory_listing_id');
    }

    public function approvedEnterpriseOrganization(): ?Organization
    {
        $registration = $this->linkedRegistration ?? $this->organization->enterpriseApplication;

        $organization = $registration?->status === EnterpriseApplicationStatus::Approved ? $registration->organization : null;

        return $organization?->is_active && $organization->verification_status === VerificationStatus::Verified ? $organization : null;
    }
}
