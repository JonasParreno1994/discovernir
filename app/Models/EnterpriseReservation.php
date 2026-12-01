<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EnterpriseReservation extends Model
{
    protected $fillable = [
        'reference', 'tourist_profile_id', 'starts_on', 'ends_on', 'units', 'guests',
        'offer_name', 'offer_kind', 'unit_price', 'total', 'status',
    ];

    protected function casts(): array
    {
        return ['starts_on' => 'immutable_date', 'ends_on' => 'immutable_date', 'unit_price' => 'decimal:2', 'total' => 'decimal:2'];
    }

    public function getRouteKeyName(): string
    {
        return 'reference';
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(EnterpriseOffer::class, 'enterprise_offer_id');
    }

    public function scopeForEnterprise(Builder $query, int $organizationId): void
    {
        $query->whereHas('offer', fn ($offer) => $offer->where('organization_id', $organizationId));
    }

    public function tourist(): BelongsTo
    {
        return $this->belongsTo(TouristProfile::class, 'tourist_profile_id');
    }
}
