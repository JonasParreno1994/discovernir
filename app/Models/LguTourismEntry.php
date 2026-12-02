<?php

namespace App\Models;

use App\Enums\LguTourismEntryKind;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LguTourismEntry extends Model
{
    protected $fillable = ['kind', 'title', 'description', 'location', 'start_date', 'end_date', 'start_time', 'end_time', 'is_public'];

    protected function casts(): array
    {
        return ['kind' => LguTourismEntryKind::class, 'start_date' => 'immutable_date:Y-m-d', 'end_date' => 'immutable_date:Y-m-d', 'is_public' => 'boolean'];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
