<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TouristProfile extends Model
{
    protected $fillable = ['user_id', 'origin', 'preferences', 'visit_code', 'companions', 'registration_details'];

    protected $hidden = ['visit_code', 'companions', 'registration_details'];

    protected function casts(): array
    {
        return [
            'origin' => 'array',
            'preferences' => 'array',
            'companions' => 'encrypted:array',
            'registration_details' => 'encrypted:array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<TouristTrip, $this> */
    public function trips(): HasMany
    {
        return $this->hasMany(TouristTrip::class);
    }

    public function tripOn(string $date): ?int
    {
        return $this->trips()
            ->where('travel_start_date', '<=', $date)->where('travel_end_date', '>=', $date)
            ->latest('id')->value('id')
            ?? $this->trips()->whereNull('travel_start_date')->latest('id')->value('id');
    }

    public function requiresMobilePreferences(): bool
    {
        return ($this->registration_details['mobile_preferences_pending'] ?? false) === true;
    }
}
