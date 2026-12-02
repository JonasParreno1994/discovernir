<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TouristVisit extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'tourist_profile_id', 'tourist_trip_id', 'organization_id', 'recorded_by', 'origin',
        'visit_date', 'visited_at', 'party_size', 'guest_name', 'companion_names', 'visit_type', 'checked_out_at',
    ];

    protected $hidden = ['guest_name', 'companion_names'];

    protected function casts(): array
    {
        return [
            'origin' => 'array',
            'visited_at' => 'immutable_datetime',
            'checked_out_at' => 'immutable_datetime',
            'guest_name' => 'encrypted',
            'companion_names' => 'encrypted:array',
        ];
    }

    /** @return BelongsTo<TouristProfile, $this> */
    public function tourist(): BelongsTo
    {
        return $this->belongsTo(TouristProfile::class, 'tourist_profile_id');
    }
}
