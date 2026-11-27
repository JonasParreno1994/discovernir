<?php

namespace App\Models;

use Database\Factories\IngestionBatchFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** @property list<array<string,mixed>> $rows */
class IngestionBatch extends Model
{
    /** @use HasFactory<IngestionBatchFactory> */
    use HasFactory;

    protected $attributes = ['status' => 'preview', 'error_count' => 0];

    protected $fillable = ['organization_id', 'source_id', 'file_hash', 'status', 'rows', 'error_count', 'created_by', 'committed_at', 'reversed_at', 'reversal_reason'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['rows' => 'array', 'committed_at' => 'immutable_datetime', 'reversed_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<DataSource, $this> */
    public function source(): BelongsTo
    {
        return $this->belongsTo(DataSource::class);
    }

    /** @return HasMany<ArrivalObservation, $this> */
    public function observations(): HasMany
    {
        return $this->hasMany(ArrivalObservation::class, 'batch_id');
    }
}
