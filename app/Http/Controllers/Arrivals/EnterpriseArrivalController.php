<?php

namespace App\Http\Controllers\Arrivals;

use App\Enums\OrganizationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\RecordedArrivalRangeRequest;
use App\Models\Organization;
use App\Models\TouristVisit;
use App\Services\OrganizationContext;
use Inertia\Inertia;
use Inertia\Response;

class EnterpriseArrivalController extends Controller
{
    public function index(RecordedArrivalRangeRequest $request, OrganizationContext $context): Response
    {
        $office = $context->membership()->organization;
        $dates = $request->range();
        $localEnterprises = Organization::query()->where('organizations.type', OrganizationType::Enterprise)
            ->where('organizations.lgu_id', $office->lgu_id);

        $visits = TouristVisit::query()->whereIn('organization_id', (clone $localEnterprises)->select('organizations.id'))
            ->whereBetween('visit_date', [$dates['start'], $dates['end']])
            ->groupBy('organization_id')
            ->selectRaw('organization_id, count(*) as check_ins, sum(party_size) as arrivals')
            ->selectRaw('sum(party_size) filter (where visit_type = ?) as overnight_guests', ['overnight'])
            ->selectRaw('sum(party_size) filter (where visit_type = ?) as day_tour_guests', ['day_tour']);

        $enterprises = $localEnterprises->leftJoinSub($visits, 'visit_totals', 'visit_totals.organization_id', '=', 'organizations.id')
            ->orderBy('organizations.name')->orderBy('organizations.id')
            ->get(['organizations.id', 'organizations.name', 'visit_totals.check_ins', 'visit_totals.arrivals',
                'visit_totals.overnight_guests', 'visit_totals.day_tour_guests'])
            ->map(fn (Organization $enterprise) => [
                'id' => $enterprise->id,
                'name' => $enterprise->name,
                'arrivals' => (int) $enterprise->getAttribute('arrivals'),
                'checkIns' => (int) $enterprise->getAttribute('check_ins'),
                'overnightGuests' => (int) $enterprise->getAttribute('overnight_guests'),
                'dayTourGuests' => (int) $enterprise->getAttribute('day_tour_guests'),
            ]);

        return Inertia::render('arrivals/enterprises', [
            'lgu' => $office->lgu->name,
            'filters' => $dates,
            'enterprises' => $enterprises,
            'totals' => [
                'arrivals' => $enterprises->sum('arrivals'),
                'checkIns' => $enterprises->sum('checkIns'),
                'overnightGuests' => $enterprises->sum('overnightGuests'),
                'dayTourGuests' => $enterprises->sum('dayTourGuests'),
            ],
        ]);
    }
}
