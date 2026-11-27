<?php

namespace App\Services;

use App\Enums\ObservationStatus;
use App\Enums\OrganizationType;
use App\Models\ArrivalObservation;
use App\Models\IngestionBatch;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class ArrivalReports
{
    public function __construct(private ArrivalAccess $access) {}

    /**
     * @param array<string,mixed> $filters
     * @return array<string,mixed> */
    public function local(array $filters): array
    {
        $base = $this->access->ownQuery();
        $organization = $this->access->organization();
        if ($organization->type === OrganizationType::Lgu) {
            $base = ArrivalObservation::query()->where('lgu_id', $organization->lgu_id)
                ->where(fn ($q) => $q->where('organization_id', $organization->id)->orWhere('status', ObservationStatus::Verified))
                ->whereHas('organization', fn ($q) => $q->available());
        }
        $query = $this->range($base, $filters);
        $statuses = (clone $query)->selectRaw('status, count(*) as count')->groupBy('status')->pluck('count', 'status');
        $rows = $this->approved($query);
        $truncated = $rows->count() > 2000;
        $rows = $rows->take(2000);
        $series = $rows->groupBy(fn ($r) => implode('|', [$r->metric_definition_id, $r->reporting_unit->value, $r->listing_id, $r->visitor_origin->value, $r->grain->value, $r->source->protocol_hash]))
            ->map(function ($group) use ($filters, $truncated) {
                $first = $group->firstOrFail();
                $points = $group->sortBy('period_start')->values();
                $overlap = $this->hasOverlap($points);
                $additive = $first->metric->aggregation_rule === 'additive_events' && ! $overlap && ! $truncated;

                return [...$this->dimensions($first), 'total' => $additive ? $points->sum('value') : null,
                    'caveat' => $additive ? 'Total of compatible event counts within this reporting entity and protocol.' : 'No total: distinct-person counts, overlapping periods, or an incomplete result cannot be added.',
                    'missing_periods' => $truncated ? null : $this->missing($points, $filters),
                    'points' => $points->map(fn ($row) => ['id' => $row->id, 'start' => $row->period_start->toDateString(), 'end' => $row->period_end->toDateString(),
                        'value' => $row->value, 'quality_flags' => $row->quality_flags, 'source' => $row->source->only(['agency', 'document_ref', 'collected_at', 'authority_status'])])->all()];
            })->values();

        return ['filters' => $filters, 'series' => $series, 'truncated' => $truncated, 'quality' => ['statuses' => $statuses,
            'flagged_verified' => $rows->filter(fn ($r) => $r->quality_flags !== [])->count(),
            'invalid_previews' => IngestionBatch::query()->where('organization_id', $this->access->organization()->id)->where('status', 'preview')->where('error_count', '>', 0)->count()],
            'caveat' => 'Approved current revisions only. Missing periods are unknown, never zero. Metrics, versions, origins, entities, grains and collection protocols remain separate.'];
    }

    /**
     * @param array<string,mixed> $filters
     * @return array<string,mixed> */
    public function aggregate(array $filters): array
    {
        $grants = $this->access->grants();
        $offices = $this->access->reportingOffices();
        $query = ArrivalObservation::query()->whereIn('organization_id', (clone $offices)->select('id'))->where('reporting_unit', 'lgu');
        $rows = $this->approved($this->range($query, $filters));
        $truncated = $rows->count() > 2000;
        $groups = $rows->take(2000)->groupBy(fn ($r) => implode('|', [$r->metric_definition_id, $r->grain->value, $r->visitor_origin->value,
            $r->period_start->toDateString(), $r->period_end->toDateString(), $r->source->protocol_hash]))
            ->map(function ($group) use ($truncated) {
                $first = $group->firstOrFail();
                $duplicateLgu = $group->groupBy('lgu_id')->contains(fn ($rows) => $rows->count() > 1);
                $canSum = $first->metric->aggregation_rule === 'additive_events' && ! $duplicateLgu && ! $truncated;

                return [...$this->dimensions($first), 'start' => $first->period_start->toDateString(), 'end' => $first->period_end->toDateString(),
                    'total' => $canSum ? $group->sum('value') : null, 'included_lgus' => $group->pluck('lgu_id')->unique()->count(),
                    'caveat' => $canSum ? 'Compatible LGU event counts for this period and protocol. Coverage is limited to authorized offices.'
                        : 'Comparison only. Unique people cannot be deduplicated across LGUs, and conflicting or incomplete results cannot be totaled.',
                    'lgus' => $group->map(fn ($row) => ['name' => $row->lgu->name, 'value' => $row->value, 'quality_flags' => $row->quality_flags])->all()];
            })->values();

        return ['filters' => $filters, 'groups' => $groups, 'granted_offices' => $grants->count(), 'authorized_offices' => $offices->count(), 'truncated' => $truncated,
            'caveat' => 'Only approved LGU-wide counts covered by an assigned government review scope or current explicit reporting grants. Geographic coverage alone does not grant access. No attraction/enterprise roll-up or regional unique-tourist total is inferred.'];
    }

    /**
     * @param Builder<ArrivalObservation> $query
     * @param array<string,mixed> $filters
     * @return Builder<ArrivalObservation> */
    private function range(Builder $query, array $filters): Builder
    {
        return $query->where('period_start', '>=', $filters['start'])->where('period_end', '<=', $filters['end']);
    }

    /**
     * @param Builder<ArrivalObservation> $query
     * @return \Illuminate\Database\Eloquent\Collection<int,ArrivalObservation> */
    private function approved(Builder $query): \Illuminate\Database\Eloquent\Collection
    {
        return $query->where('status', ObservationStatus::Verified)->whereHas('organization', fn ($q) => $q->available())
            ->with(['metric', 'source', 'listing.publishedRevision', 'lgu'])->orderBy('period_start')->orderBy('id')->limit(2001)->get();
    }

    /**
     * @return array<string,mixed> */
    private function dimensions(ArrivalObservation $row): array
    {
        return ['metric' => $row->metric->name, 'metric_code' => $row->metric->code, 'version' => $row->metric->version,
            'unit' => $row->metric->unit->value, 'reporting_unit' => $row->reporting_unit->value,
            'entity' => $row->listing?->publishedRevision->title ?? ($row->listing_id ? 'Archived listing #'.$row->listing_id : 'LGU-wide'),
            'origin' => $row->visitor_origin->value, 'grain' => $row->grain->value, 'methodology' => $row->source->methodology,
            'coverage' => $row->source->coverage, 'authority_status' => $row->source->authority_status, 'aggregation_rule' => $row->metric->aggregation_rule];
    }

    /**
     * @param Collection<int,ArrivalObservation> $rows */
    private function hasOverlap(Collection $rows): bool
    {
        $end = null;
        foreach ($rows as $row) {
            if ($end !== null && $row->period_start->lte($end)) {
                return true;
            }
            $end = $row->period_end;
        }

        return false;
    }

    /**
     * @param Collection<int,ArrivalObservation> $rows
     * @param array<string,mixed> $filters
     * @return array{count:int,examples:list<string>,expected:int,reported:int,percent:float|null} */
    private function missing(Collection $rows, array $filters): array
    {
        $grain = $rows->firstOrFail()->grain->value;
        $cursor = CarbonImmutable::parse($filters['start']);
        $cursor = match ($grain) {
            'daily' => $cursor, 'monthly' => $cursor->startOfMonth(), 'annual' => $cursor->startOfYear()
        };
        $present = $rows->mapWithKeys(fn ($r) => [$r->period_start->toDateString() => true]);
        $count = 0;
        $expected = 0;
        $examples = [];
        while ($cursor->lte($filters['end'])) {
            $end = match ($grain) {
                'daily' => $cursor, 'monthly' => $cursor->endOfMonth(), 'annual' => $cursor->endOfYear()
            };
            if ($cursor->toDateString() >= $filters['start'] && $end->toDateString() <= $filters['end']) {
                $expected++;
                if (! $present->has($cursor->toDateString())) {
                    $count++;
                    if (count($examples) < 24) {
                        $examples[] = $cursor->toDateString();
                    }
                }
            }
            $cursor = match ($grain) {
                'daily' => $cursor->addDay(), 'monthly' => $cursor->addMonth(), 'annual' => $cursor->addYear()
            };
        }

        return ['count' => $count, 'examples' => $examples, 'expected' => $expected, 'reported' => $expected - $count,
            'percent' => $expected > 0 ? round(($expected - $count) / $expected * 100, 1) : null];
    }
}
