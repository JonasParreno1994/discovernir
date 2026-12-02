<?php

namespace App\Http\Controllers\Catalog;

use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\ClearCapacityLimitRequest;
use App\Http\Requests\Catalog\SaveCapacityLimitRequest;
use App\Services\LguCapacityPlanning;
use App\Services\LguVisitForecast;
use App\Services\OrganizationContext;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class CapacityPlanningController extends Controller
{
    public function index(OrganizationContext $context, LguVisitForecast $forecast, LguCapacityPlanning $planning): Response
    {
        $office = $context->membership()->organization;
        $today = CarbonImmutable::today('Asia/Manila');

        return Inertia::render('catalog/capacity-planning', [
            'lgu' => $office->lgu->name,
            'months' => $planning->assess($office, $today, $forecast->calendar($office, $today)['months']),
            'warningPercent' => LguCapacityPlanning::WARNING_PERCENT,
        ]);
    }

    public function update(SaveCapacityLimitRequest $request, string $month, OrganizationContext $context, LguCapacityPlanning $planning): RedirectResponse
    {
        $data = $request->validated();
        $planning->save($context->membership()->organization, $this->editableMonth($month), (int) $data['visit_limit'], $data['source_reference'], $request->user());

        return to_route('catalog.capacity.index')->with('success', 'Monthly visit limit saved.');
    }

    public function destroy(ClearCapacityLimitRequest $request, string $month, OrganizationContext $context, LguCapacityPlanning $planning): RedirectResponse
    {
        $planning->clear($context->membership()->organization, $this->editableMonth($month), $request->user());

        return to_route('catalog.capacity.index')->with('success', 'Monthly visit limit cleared.');
    }

    private function editableMonth(string $month): string
    {
        $today = CarbonImmutable::today('Asia/Manila');
        abort_unless($month >= $today->format('Y-m') && $month <= $today->endOfYear()->format('Y-m'), 404);

        return $month.'-01';
    }
}
