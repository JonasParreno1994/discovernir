<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TouristTrip extends Model
{
    protected $fillable = ['companions', 'travel_start_date', 'travel_end_date'];

    protected $hidden = ['companions'];

    protected function casts(): array
    {
        return [
            'companions' => 'encrypted:array',
            'travel_start_date' => 'immutable_date',
            'travel_end_date' => 'immutable_date',
        ];
    }
}
