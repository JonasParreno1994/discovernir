<?php

namespace App\Models;

use App\Enums\RevisionStatus;
use Carbon\CarbonImmutable;
use Database\Factories\CatalogRevisionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property CarbonImmutable|null $reviewed_at
 * @property CarbonImmutable|null $submitted_at
 * @property list<int> $contributor_ids
 * @property RevisionStatus $status
 * @property array<string, mixed> $data
 */
class CatalogRevision extends Model
{
    /** @use HasFactory<CatalogRevisionFactory> */
    use HasFactory;

    protected $fillable = ['listing_id', 'normalized_title', 'contributor_ids', 'version', 'lock_version', 'status', 'title', 'category_id', 'latitude', 'longitude', 'data', 'registration_reference', 'created_by', 'submitted_by', 'submitted_at', 'reviewed_by', 'reviewed_at', 'review_notes'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['status' => RevisionStatus::class, 'data' => 'array', 'contributor_ids' => 'array', 'latitude' => 'decimal:7', 'longitude' => 'decimal:7', 'submitted_at' => 'immutable_datetime', 'reviewed_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<CatalogListing, $this> */
    public function listing(): BelongsTo
    {
        return $this->belongsTo(CatalogListing::class, 'listing_id');
    }

    /** @return BelongsTo<CatalogCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(CatalogCategory::class, 'category_id');
    }
}
