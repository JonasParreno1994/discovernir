<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrganizationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\RecordedArrivalRangeRequest;
use App\Models\DemandForecastRun;
use App\Models\Lgu;
use App\Models\TouristVisit;
use App\Services\ArrivalAccess;
use App\Services\ArrivalPilotBacktest;
use App\Services\ArrivalReadiness;
use App\Services\GovernmentScope;
use App\Services\LguApplications;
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
                'province' => $lgu->getAttribute('province_name'),
                'checkIns' => (int) $lgu->getAttribute('check_ins'),
                'arrivals' => (int) $lgu->getAttribute('arrivals'),
            ]);

        return Inertia::render('admin/tourist-arrivals', [
            'filters' => $dates,
            'lgus' => $lgus,
            'totalArrivals' => $lgus->sum('arrivals'),
            'totalCheckIns' => $lgus->sum('checkIns'),
        ]);
    }

    public function readiness(Request $request, ArrivalReadiness $readiness, ArrivalPilotBacktest $backtest, ArrivalAccess $access, GovernmentScope $government): Response
    {
        $metrics = $readiness->metrics();
        $filters = $request->validate([
            'metric' => ['nullable', 'string', Rule::in($metrics->pluck('code')->all())],
            'pilot_lgu' => ['sometimes', 'required', 'integer', 'min:1'],
        ]);
        $metric = $filters['metric'] ?? 'visits';
        $pilotRequested = isset($filters['pilot_lgu']);
        $pilot = $pilotRequested ? $backtest->run($metric, (int) $filters['pilot_lgu']) : null;
        $offices = $access->reportingOffices();
        $report = $readiness->report($metric);
        $officeLgus = $offices->distinct()->pluck('lgu_id')->all();
        $runs = $pilotRequested ? DemandForecastRun::query()
            ->where('lgu_id', (int) $filters['pilot_lgu'])->where('metric', $metric)
            ->whereIn('organization_id', $offices->select('id'))->latest('updated_at')->orderByDesc('id')->limit(12)->get()
            ->map(fn (DemandForecastRun $run) => [
                'id' => $run->id, 'month' => $run->target_month->format('Y-m'), 'cutoff' => $run->cutoff_at->toIso8601String(),
                'modelVersion' => $run->model_version, 'datasetVersion' => $run->dataset_version, 'status' => $run->status,
                'unit' => $run->result['unit'], 'seasonal' => $run->result['seasonal'], 'arrivalsOnly' => $run->result['arrivalsOnly'],
                'withWeather' => $run->result['withWeather'], 'weatherSource' => $run->result['weatherSource'],
                'uncertainty' => $run->result['uncertainty'],
            ]) : [];

        return Inertia::render('admin/arrival-readiness', [
            'metric' => $metric,
            'metrics' => $metrics,
            'pilot' => $pilot,
            'pilotUnavailable' => $pilotRequested && $pilot === null,
            'forecastRuns' => $runs,
            'selectedLgu' => $pilotRequested ? (int) $filters['pilot_lgu'] : null,
            'officeLgus' => $officeLgus,
            'canImportWeather' => $government->canReview(),
            ...$report,
        ]);
    }
}
