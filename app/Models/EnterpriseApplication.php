<?php

namespace App\Models;

use App\Enums\EnterpriseApplicationStatus;
use App\Enums\OrganizationType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EnterpriseApplication extends Model
{
    protected $fillable = [
        'reference', 'user_id', 'lgu_id', 'barangay_id', 'category_id', 'organization_id', 'directory_listing_id',
        'status', 'version', 'legal_name', 'trade_name', 'establishment_type', 'address', 'latitude', 'longitude', 'business_phone', 'business_email',
        'representative_name', 'representative_position', 'representative_phone', 'submission_email',
        'permit_number', 'permit_key', 'permit_expires_on', 'permit_path', 'authorization_path',
        'accreditation_number', 'accreditation_expires_on', 'is_example',
    ];

    protected $hidden = ['permit_path', 'authorization_path', 'permit_key'];

    protected function casts(): array
    {
        return [
            'status' => EnterpriseApplicationStatus::class,
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'permit_expires_on' => 'immutable_date',
            'accreditation_expires_on' => 'immutable_date',
            'is_example' => 'boolean',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'reference';
    }

    /** @param Builder<EnterpriseApplication> $query */
    public function scopePublicApproved(Builder $query): void
    {
        $query->where('status', EnterpriseApplicationStatus::Approved)
            ->whereHas('organization', fn ($query) => $query->available()->where('type', OrganizationType::Enterprise));
    }

    /** @return BelongsTo<User, $this> */
    public function applicant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<Lgu, $this> */
    public function lgu(): BelongsTo
    {
        return $this->belongsTo(Lgu::class);
    }

    /** @return BelongsTo<Barangay, $this> */
    public function barangay(): BelongsTo
    {
        return $this->belongsTo(Barangay::class);
    }

    /** @return BelongsTo<CatalogCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(CatalogCategory::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
