<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ArrivalGrain;
use App\Enums\ObservationStatus;
use App\Enums\OrganizationType;
use App\Enums\ReportingUnit;
use App\Enums\VisitorOrigin;
use App\Http\Controllers\Controller;
use App\Http\Requests\RecordedArrivalRangeRequest;
use App\Models\ArrivalObservation;
use App\Models\Lgu;
use App\Models\MetricDefinition;
use App\Models\TouristVisit;
use App\Services\ArrivalAccess;
use App\Services\LguApplications;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TouristArrivalController extends Controller
{
    public function index(RecordedArrivalRangeRequest $request): Response
    {
        $dates = $request->range();

        $visits = TouristVisit::query()
            ->join('organizations', 'organizations.id', '=', 'tourist_visits.organization_id')
            ->where('organizations.type', OrganizationType::Enterprise)
            ->whereBetween('tourist_visits.visit_date', [$dates['start'], $dates['end']])
            ->groupBy('organizations.lgu_id')
            ->selectRaw('organizations.lgu_id, count(*) as check_ins, sum(tourist_visits.party_size) as arrivals');

        $lgus = Lgu::query()
            ->join('provinces', 'provinces.id', '=', 'lgus.province_id')
            ->join('regions', 'regions.id', '=', 'provinces.region_id')
            ->where('regions.psgc_code', LguApplications::REGION_CODE)
            ->leftJoinSub($visits, 'visit_totals', 'visit_totals.lgu_id', '=', 'lgus.id')
            ->orderBy('provinces.name')->orderBy('lgus.name')->orderBy('lgus.id')
            ->get(['lgus.id', 'lgus.name', 'provinces.name as province_name', 'visit_totals.check_ins', 'visit_totals.arrivals'])
            ->map(fn (Lgu $lgu) => [
                'id' => $lgu->id,
                'name' => $lgu->name,
                'province' => $lgu->province_name,
                'checkIns' => (int) $lgu->check_ins,
                'arrivals' => (int) $lgu->arrivals,
            ]);

        return Inertia::render('admin/tourist-arrivals', [
            'filters' => $dates,
            'lgus' => $lgus,
            'totalArrivals' => $lgus->sum('arrivals'),
            'totalCheckIns' => $lgus->sum('checkIns'),
        ]);
    }

    public function readiness(Request $request, ArrivalAccess $access): Response
    {
        $offices = $access->reportingOffices();
        $metrics = MetricDefinition::query()->whereJsonContains('reporting_units', ReportingUnit::Lgu->value)
            ->orderBy('name')->orderByDesc('version')->get(['code', 'name'])->unique('code')->values();
        $filters = $request->validate(['metric' => ['nullable', 'string', Rule::in($metrics->pluck('code')->all())]]);
        $metric = $filters['metric'] ?? 'visits';
        $end = CarbonImmutable::today('Asia/Manila')->startOfMonth();
        $start = $end->subMonths(36);
        $months = array_map(fn (int $offset) => $start->addMonths($offset)->format('Y-m'), range(0, 35));
        $base = ArrivalObservation::query()
            ->whereIn('organization_id', $offices->select('id'))
            ->where('reporting_unit', ReportingUnit::Lgu)
            ->where('grain', ArrivalGrain::Monthly)
            ->where('visitor_origin', VisitorOrigin::All)
            ->where('status', ObservationStatus::Verified)
            ->where('period_end', '<', $end->toDateString())
            ->whereHas('metric', fn ($query) => $query->where('code', $metric));
        $latest = (clone $base)->selectRaw('lgu_id, max(period_start) as latest_month')->groupBy('lgu_id')
            ->pluck('latest_month', 'lgu_id');
        $history = $base->where('period_start', '>=', $start->toDateString())
            ->with('source:id,protocol_hash')->get(['lgu_id', 'period_start', 'source_id', 'metric_definition_id'])
            ->groupBy('lgu_id');
        $lgus = Lgu::query()->with('province:id,name')
            ->whereHas('province.region', fn ($query) => $query->where('psgc_code', LguApplications::REGION_CODE))
            ->orderBy('name')->orderBy('id')->get(['id', 'name', 'province_id'])
            ->map(function (Lgu $lgu) use ($history, $latest, $months): array {
                $records = $history->get($lgu->id, collect());
                $byMonth = $records->groupBy(fn (ArrivalObservation $row) => $row->period_start->format('Y-m'));

                return [
                    'id' => $lgu->id,
                    'name' => $lgu->name,
                    'province' => $lgu->province->name,
                    'latestMonth' => isset($latest[$lgu->id]) ? substr($latest[$lgu->id], 0, 7) : null,
                    'verifiedMonths' => $byMonth->count(),
                    'missingMonths' => array_values(array_diff($months, $byMonth->keys()->all())),
                    'overlappingMonths' => $byMonth->filter(fn ($rows) => $rows->count() > 1)->keys()->all(),
                    'methodChanged' => $records->pluck('source.protocol_hash')->unique()->count() > 1,
                    'definitionChanged' => $records->pluck('metric_definition_id')->unique()->count() > 1,
                ];
            });

        return Inertia::render('admin/arrival-readiness', [
            'metric' => $metric,
            'metrics' => $metrics,
            'startMonth' => $months[0],
            'endMonth' => $months[35],
            'lgus' => $lgus,
        ]);
    }
}
