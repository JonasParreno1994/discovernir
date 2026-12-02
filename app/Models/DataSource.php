<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\DataSourceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property CarbonImmutable $collected_at */
class DataSource extends Model
{
    /** @use HasFactory<DataSourceFactory> */
    use HasFactory;

    protected $fillable = ['organization_id', 'agency', 'source_type', 'document_ref', 'collected_at', 'authority_status', 'methodology', 'coverage', 'deduplication_method', 'protocol_hash', 'created_by'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['collected_at' => 'immutable_date'];
    }

    public function isTestData(): bool
    {
        return preg_match('/\b(?:mock|synthetic)\b/i', implode(' ', [
            $this->agency, $this->document_ref, $this->methodology, $this->coverage,
        ])) === 1;
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
