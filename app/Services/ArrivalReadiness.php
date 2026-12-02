<?php

namespace App\Services;

use App\Enums\ReportingUnit;
use App\Models\ArrivalObservation;
use App\Models\Lgu;
use App\Models\MetricDefinition;
use App\Models\Organization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as SupportCollection;

/**
 * @phpstan-type ReadinessReport array{
 *     startMonth: string,
 *     endMonth: string,
 *     requiredMonths: int,
 *     lgus: list<array{
 *         id: int,
 *         name: string,
 *         province: string,
 *         latestMonth: string|null,
 *         verifiedMonths: int,
 *         missingMonths: list<string>,
 *         overlappingMonths: list<string>,
 *         methodChanged: bool,
 *         definitionChanged: bool,
 *         status: 'ready'|'insufficient_history'|'needs_review'
 *     }>
 * }
 */
class ArrivalReadiness
{
    private const REQUIRED_MONTHS = 36;

    public function __construct(private ArrivalAccess $access) {}

    /** @return Collection<int, MetricDefinition> */
    public function metrics(): Collection
    {
        abort_unless($this->access->canAggregate(), 403);

        return MetricDefinition::query()->whereJsonContains('reporting_units', ReportingUnit::Lgu->value)
            ->orderBy('name')->orderByDesc('version')->get(['code', 'name'])->unique('code')->values();
    }

    /**
     * Passing an LGU ID requires access to that LGU's reporting office.
     *
     * @return ReadinessReport
     */
    public function report(string $metric, ?int $lguId = null): array
    {
        return $this->snapshot($metric, $lguId)['report'];
    }

    /** @return array{lgu: string, records: list<ArrivalObservation>}|null */
    public function pilotSeries(string $metric, int $lguId): ?array
    {
        $snapshot = $this->snapshot($metric, $lguId);
        $lgu = $snapshot['report']['lgus'][0];

        if ($lgu['status'] !== 'ready') {
            return null;
        }

        return [
            'lgu' => $lgu['name'],
            'records' => array_values($snapshot['history']->get($lguId, collect())->sortBy('period_start')->all()),
        ];
    }

    /** @return array{status: string, records: list<ArrivalObservation>} */
    public function scheduledSeries(Organization $office, string $metric, CarbonImmutable $cutoff): array
    {
        $offices = Organization::query()->whereKey($office->id);
        $snapshot = $this->snapshot($metric, $office->lgu_id, $offices, $cutoff);
        $status = $snapshot['report']['lgus'][0]['status'] ?? 'insufficient_history';

        return [
            'status' => $status,
            'records' => array_values($snapshot['history']->get($office->lgu_id, collect())->sortBy('period_start')->all()),
        ];
    }

    /**
     * @param  Builder<Organization>|null  $offices
     * @return array{report: ReadinessReport, history: SupportCollection<array-key, SupportCollection<int, ArrivalObservation>>}
     */
    private function snapshot(string $metric, ?int $lguId, ?Builder $offices = null, ?CarbonImmutable $cutoff = null): array
    {
        $offices ??= $this->access->reportingOffices();
        $lgus = Lgu::query()->with('province:id,name')
            ->whereHas('province.region', fn ($query) => $query->where('psgc_code', LguApplications::REGION_CODE))
            ->when($lguId !== null, fn ($query) => $query->whereKey($lguId)
                ->whereIn('id', (clone $offices)->select('lgu_id')))
            ->orderBy('name')->orderBy('id')->get(['id', 'name', 'province_id']);

        abort_if($lguId !== null && $lgus->isEmpty(), 404);

        $end = $cutoff ?? CarbonImmutable::today('Asia/Manila')->startOfMonth();
        $start = $end->subMonths(self::REQUIRED_MONTHS);
        $months = array_map(fn (int $offset) => $start->addMonths($offset)->format('Y-m'), range(0, self::REQUIRED_MONTHS - 1));

        $observations = ArrivalObservation::query()
            ->whereIn('lgu_id', $lgus->modelKeys())
            ->whereIn('organization_id', $offices->select('id'))
            ->verifiedMonthlyLgu($metric)
            ->where('period_end', '<', $end->toDateString());

        $latest = (clone $observations)->selectRaw('lgu_id, max(period_start) as latest_month')
            ->groupBy('lgu_id')->pluck('latest_month', 'lgu_id');
        $history = $observations->where('period_start', '>=', $start->toDateString())
            ->orderBy('period_start')->orderBy('id')
            ->with('source:id,protocol_hash,agency,document_ref,methodology,coverage')
            ->get(['id', 'lgu_id', 'period_start', 'source_id', 'metric_definition_id', 'value', 'reviewed_at'])
            ->toBase()->groupBy('lgu_id');

        $rows = [];
        foreach ($lgus as $lgu) {
            $records = $history->get($lgu->id, collect());
            $byMonth = $records->groupBy(fn (ArrivalObservation $row) => $row->period_start->format('Y-m'));
            $missing = array_values(array_diff($months, $byMonth->keys()->all()));
            $overlaps = array_values(array_filter($months, fn (string $month) => ($byMonth->get($month)?->count() ?? 0) > 1));
            $methodChanged = $records->pluck('source.protocol_hash')->unique()->count() > 1;
            $definitionChanged = $records->pluck('metric_definition_id')->unique()->count() > 1;

            $rows[] = [
                'id' => $lgu->id,
                'name' => $lgu->name,
                'province' => $lgu->province->name,
                'latestMonth' => isset($latest[$lgu->id]) ? substr($latest[$lgu->id], 0, 7) : null,
                'verifiedMonths' => $byMonth->count(),
                'missingMonths' => $missing,
                'overlappingMonths' => $overlaps,
                'methodChanged' => $methodChanged,
                'definitionChanged' => $definitionChanged,
                'status' => match (true) {
                    $overlaps !== [] || $methodChanged || $definitionChanged => 'needs_review',
                    $missing !== [] => 'insufficient_history',
                    default => 'ready',
                },
            ];
        }

        return [
            'report' => [
                'startMonth' => $start->format('Y-m'),
                'endMonth' => $end->subMonth()->format('Y-m'),
                'requiredMonths' => self::REQUIRED_MONTHS,
                'lgus' => $rows,
            ],
            'history' => $history,
        ];
    }
}
