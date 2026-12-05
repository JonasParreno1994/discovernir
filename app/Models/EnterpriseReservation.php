<?php

namespace App\Models;

use App\Events\ReservationUpdated;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EnterpriseReservation extends Model
{
    protected $fillable = [
        'reference', 'tourist_profile_id', 'starts_on', 'ends_on', 'units', 'guests',
        'offer_name', 'offer_kind', 'unit_price', 'total', 'status',
    ];

    protected static function booted(): void
    {
        // New requests and status changes refresh the open enterprise and tourist pages.
        static::created(fn (self $reservation) => event(ReservationUpdated::forReservation($reservation)));
        static::updated(function (self $reservation) {
            if ($reservation->wasChanged('status')) {
                event(ReservationUpdated::forReservation($reservation));
            }
        });
    }

    protected function casts(): array
    {
        return ['starts_on' => 'immutable_date', 'ends_on' => 'immutable_date', 'unit_price' => 'decimal:2', 'total' => 'decimal:2'];
    }

    public function getRouteKeyName(): string
    {
        return 'reference';
    }

    public function canBeCancelledByTourist(string $today): bool
    {
        return $this->status === 'pending' || ($this->status === 'confirmed' && $this->starts_on->toDateString() > $today);
    }

    /** @return BelongsTo<EnterpriseOffer, $this> */
    public function offer(): BelongsTo
    {
        return $this->belongsTo(EnterpriseOffer::class, 'enterprise_offer_id');
    }

    /** @param Builder<EnterpriseReservation> $query */
    public function scopeForEnterprise(Builder $query, int $organizationId): void
    {
        $query->whereHas('offer', fn ($offer) => $offer->where('organization_id', $organizationId));
    }

    /** @return BelongsTo<TouristProfile, $this> */
    public function tourist(): BelongsTo
    {
        return $this->belongsTo(TouristProfile::class, 'tourist_profile_id');
    }
}
