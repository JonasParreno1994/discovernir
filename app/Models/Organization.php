<?php

namespace App\Models;

use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Services\OrganizationContext;
use Database\Factories\OrganizationFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property string $name
 * @property OrganizationType $type
 * @property int|null $region_id
 * @property int|null $province_id
 * @property int|null $lgu_id
 * @property VerificationStatus $verification_status
 * @property bool $is_active
 * @property string|null $contact_email
 * @property string|null $contact_phone
 * @property string|null $description
 * @property-read int $pending_memberships_count
 * @property-read Region|null $region
 * @property-read Province|null $province
 * @property-read Lgu|null $lgu
 */
class Organization extends Model
{
    /** @use HasFactory<OrganizationFactory> */
    use HasFactory;

    protected $fillable = ['name', 'type', 'region_id', 'province_id', 'lgu_id', 'verification_status', 'is_active', 'verified_by', 'verified_at', 'contact_email', 'contact_phone', 'description'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['type' => OrganizationType::class, 'verification_status' => VerificationStatus::class, 'is_active' => 'boolean', 'verified_at' => 'datetime'];
    }

    /** @return BelongsTo<Region, $this> */
    public function region(): BelongsTo
    {
        return $this->belongsTo(Region::class);
    }

    /** @return BelongsTo<Province, $this> */
    public function province(): BelongsTo
    {
        return $this->belongsTo(Province::class);
    }

    /** @return BelongsTo<Lgu, $this> */
    public function lgu(): BelongsTo
    {
        return $this->belongsTo(Lgu::class);
    }

    /** @return HasMany<OrganizationMembership, $this> */
    public function memberships(): HasMany
    {
        return $this->hasMany(OrganizationMembership::class);
    }

    /** @return HasMany<OrganizationInvitation, $this> */
    public function invitations(): HasMany
    {
        return $this->hasMany(OrganizationInvitation::class);
    }

    /** @param Builder<Organization> $query */
    public function scopeAvailable(Builder $query): void
    {
        $query->where('is_active', true)->where('verification_status', VerificationStatus::Verified);
    }

    /** @return HasOne<EnterpriseApplication, $this> */
    public function enterpriseApplication(): HasOne
    {
        return $this->hasOne(EnterpriseApplication::class);
    }

    /** @param Builder<Organization> $query */
    public function scopeForContext(Builder $query, OrganizationContext $context): void
    {
        $membership = $context->membership();
        $query->whereKey($membership === null ? 0 : $membership->organization_id);
    }
}
