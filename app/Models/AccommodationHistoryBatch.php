<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AccommodationHistoryBatch extends Model
{
    protected $fillable = ['organization_id', 'establishment_id', 'kind', 'status', 'submitted_by', 'reviewed_by', 'reviewed_at', 'review_reason'];

    protected function casts(): array
    {
        return ['reviewed_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<Organization, $this> */
    public function establishment(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
