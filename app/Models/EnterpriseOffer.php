<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EnterpriseOffer extends Model
{
    public const PHOTO_LIMIT = 5;

    public const DETAILS = ['id', 'name', 'kind', 'description', 'bed_setup', 'area_sqm', 'amenities', 'price', 'capacity'];

    protected $fillable = ['organization_id', 'name', 'kind', 'description', 'bed_setup', 'area_sqm', 'amenities', 'price', 'capacity', 'units', 'is_active'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'is_active' => 'boolean', 'area_sqm' => 'integer'];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return HasMany<EnterpriseReservation, $this> */
    public function reservations(): HasMany
    {
        return $this->hasMany(EnterpriseReservation::class);
    }

    /** @return HasMany<EnterpriseOfferPhoto, $this> */
    public function photos(): HasMany
    {
        return $this->hasMany(EnterpriseOfferPhoto::class)->orderBy('id');
    }
}
