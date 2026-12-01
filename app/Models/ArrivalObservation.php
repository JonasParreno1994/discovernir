<?php

namespace App\Models;

use App\Enums\ArrivalGrain;
use App\Enums\ObservationStatus;
use App\Enums\ReportingUnit;
use App\Enums\VisitorOrigin;
use Carbon\CarbonImmutable;
use Database\Factories\ArrivalObservationFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property list<string> $quality_flags
 * @property ObservationStatus $status
 * @property ArrivalGrain $grain
 * @property ReportingUnit $reporting_unit
 * @property VisitorOrigin $visitor_origin
 * @property CarbonImmutable $period_start
 * @property CarbonImmutable $period_end
 * @property CarbonImmutable|null $reviewed_at
 */
class ArrivalObservation extends Model
{
    /** @use HasFactory<ArrivalObservationFactory> */
    use HasFactory;

    protected $attributes = ['status' => 'draft', 'lock_version' => 1, 'revision' => 1, 'quality_flags' => '[]'];

    protected $fillable = ['organization_id', 'lgu_id', 'metric_definition_id', 'source_id', 'batch_id', 'listing_id', 'reporting_unit', 'visitor_origin', 'period_start', 'period_end', 'grain', 'value', 'status', 'lock_version', 'revision', 'replaces_id', 'correction_reason', 'quality_flags', 'created_by', 'submitted_by', 'reviewed_by', 'submitted_at', 'reviewed_at', 'review_notes', 'void_reason'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['status' => ObservationStatus::class, 'grain' => ArrivalGrain::class, 'reporting_unit' => ReportingUnit::class, 'visitor_origin' => VisitorOrigin::class, 'period_start' => 'immutable_date', 'period_end' => 'immutable_date', 'submitted_at' => 'immutable_datetime', 'reviewed_at' => 'immutable_datetime', 'quality_flags' => 'array', 'value' => 'integer'];
    }

    /** @param Builder<self> $query */
    public function scopeVerifiedMonthlyLgu(Builder $query, string $metric): void
    {
        $query->where('reporting_unit', ReportingUnit::Lgu)
            ->where('grain', ArrivalGrain::Monthly)
            ->where('visitor_origin', VisitorOrigin::All)
            ->where('status', ObservationStatus::Verified)
            ->whereRaw("period_start = date_trunc('month', period_start::timestamp)::date")
            ->whereRaw("period_end = (period_start + interval '1 month' - interval '1 day')::date")
            ->whereHas('metric', fn ($query) => $query->where('code', $metric)
                ->whereJsonContains('reporting_units', ReportingUnit::Lgu->value));
    }

    /** @return BelongsTo<MetricDefinition, $this> */
    public function metric(): BelongsTo
    {
        return $this->belongsTo(MetricDefinition::class, 'metric_definition_id');
    }

    /** @return BelongsTo<DataSource, $this> */
    public function source(): BelongsTo
    {
        return $this->belongsTo(DataSource::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Lgu, $this> */
    public function lgu(): BelongsTo
    {
        return $this->belongsTo(Lgu::class);
    }

    /** @return BelongsTo<CatalogListing, $this> */
    public function listing(): BelongsTo
    {
        return $this->belongsTo(CatalogListing::class);
    }

    /** @return BelongsTo<ArrivalObservation, $this> */
    public function replaces(): BelongsTo
    {
        return $this->belongsTo(ArrivalObservation::class, 'replaces_id');
    }

    /** @return HasMany<ArrivalObservation, $this> */
    public function corrections(): HasMany
    {
        return $this->hasMany(ArrivalObservation::class, 'replaces_id');
    }
}
