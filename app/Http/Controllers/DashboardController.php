<?php

namespace App\Http\Controllers;

use App\Enums\CatalogKind;
use App\Enums\OrganizationType;
use App\Models\CatalogListing;
use App\Models\EnterpriseReservation;
use App\Models\Organization;
use App\Models\TouristVisit;
use App\Services\OrganizationContext;
use Carbon\CarbonImmutable;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(OrganizationContext $context, LguGalleryController $gallery): Response
    {
        $membership = $context->membership();
        $activity = null;
        if ($membership && $context->canRecordGuestVisits($membership)) {
            $today = today('Asia/Manila');
            $visits = TouristVisit::query()->where('organization_id', $membership->organization_id);
            $activity = [
                'date' => $today->format('l, F j, Y'),
                'arrivals' => (int) (clone $visits)->where('visit_date', $today->toDateString())->sum('party_size'),
                'checkedIn' => (int) $visits->whereNotNull('visit_type')->whereNull('checked_out_at')->sum('party_size'),
                'pendingReservations' => $context->hasEnterpriseApplicationApproval()
                    ? EnterpriseReservation::query()->forEnterprise($membership->organization_id)->where('status', 'pending')->count()
                    : null,
            ];
        }

        $lguOverview = null;
        if ($context->canViewEnterpriseArrivals($membership)) {
            $lgu = $membership->organization->lgu;
            $today = CarbonImmutable::today('Asia/Manila');
            $enterprises = Organization::query()->where('type', OrganizationType::Enterprise)->where('lgu_id', $lgu->id);
            $firstMonth = $today->startOfMonth()->subMonths(5);
            $monthlyTotals = TouristVisit::query()->whereIn('organization_id', (clone $enterprises)->select('id'))
                ->whereBetween('visit_date', [$firstMonth->toDateString(), $today->toDateString()])
                ->selectRaw("to_char(visit_date, 'YYYY-MM') as month, sum(party_size) as arrivals")
                ->groupBy('month')->pluck('arrivals', 'month');
            $arrivalTrend = collect(range(0, 5))->map(function (int $offset) use ($firstMonth, $monthlyTotals) {
                $month = $firstMonth->addMonths($offset);

                return ['month' => $month->format('M Y'), 'arrivals' => (int) ($monthlyTotals[$month->format('Y-m')] ?? 0)];
            });
            $lguOverview = [
                'id' => $lgu->id,
                'name' => $lgu->name,
                'province' => $lgu->province->name,
                'photo' => $gallery->forLgu($lgu->id)[0]['url'] ?? null,
                'month' => $today->format('F Y'),
                'arrivals' => $arrivalTrend->last()['arrivals'],
                'arrivalTrend' => $arrivalTrend,
                'enterprises' => $enterprises->available()->count(),
                'attractions' => CatalogListing::query()->publicApproved()->where('kind', CatalogKind::Attraction)
                    ->where('organization_id', $membership->organization_id)->count(),
            ];
        }

        return Inertia::render('dashboard', ['enterpriseActivity' => $activity, 'lguOverview' => $lguOverview]);
    }
}
