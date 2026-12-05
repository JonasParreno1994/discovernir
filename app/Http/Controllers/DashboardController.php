<?php

namespace App\Http\Controllers;

use App\Enums\CatalogKind;
use App\Enums\MembershipRole;
use App\Enums\OrganizationType;
use App\Models\CatalogListing;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\TouristVisit;
use App\Services\DemandForecastRegistry;
use App\Services\EnterpriseGuestActivity;
use App\Services\EnterpriseReservations;
use App\Services\GovernmentScope;
use App\Services\LguCapacityPlanning;
use App\Services\LguVisitForecast;
use App\Services\OrganizationContext;
use App\Services\WebsiteTraffic;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, WebsiteTraffic $traffic, OrganizationContext $context, LguGalleryController $gallery, GovernmentScope $government, LguVisitForecast $forecast, LguCapacityPlanning $planning, DemandForecastRegistry $registry, EnterpriseGuestActivity $enterpriseGuests, EnterpriseReservations $bookings): Response
    {
        $membership = $context->membership();
        $activity = null;
        if ($membership && $context->canRecordGuestVisits($membership)) {
            $today = today('Asia/Manila');
            $guests = $enterpriseGuests->totals($membership->organization_id, $today->toDateString());
            $activity = [
                'date' => $today->format('l, F j, Y'),
                'arrivals' => $guests['today'],
                'checkedIn' => $guests['checkedIn'],
                'pendingReservations' => $context->hasEnterpriseApplicationApproval()
                    ? $bookings->pendingCount($membership->organization_id)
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
            $calendar = $forecast->calendar($membership->organization, $today);
            $month = $today->startOfMonth();
            $currentForecast = $calendar['months'][$month->month - 1]['forecast'] ?? null;
            $capacityMonths = $planning->assess($membership->organization, $today, $calendar['months']);
            $lguOverview = [
                'id' => $lgu->id,
                'name' => $lgu->name,
                'province' => $lgu->province->name,
                'photo' => $gallery->forLgu($lgu->id)[0]['url'] ?? null,
                'month' => $today->format('F Y'),
                'arrivals' => $arrivalTrend->last()['arrivals'],
                'arrivalTrend' => $arrivalTrend,
                'visitForecast' => $calendar + ['uncertainty' => $calendar['testData'] ? null : $registry->dashboardRange($membership->organization, $month, $currentForecast)],
                'capacityFlags' => count(array_filter($capacityMonths, fn ($month) => in_array($month['status'], ['approaching', 'at_or_above'], true))),
                'enterprises' => $enterprises->available()->count(),
                'attractions' => CatalogListing::query()->publicApproved()->where('kind', CatalogKind::Attraction)
                    ->where('organization_id', $membership->organization_id)->count(),
            ];
        }

        $provincialOverview = null;
        if ($membership?->role === MembershipRole::ProvincialAdmin) {
            $filters = $request->validate(['forecast_lgu' => ['sometimes', 'required', 'integer', 'min:1']]);
            $selected = isset($filters['forecast_lgu'])
                ? $government->lgus()->findOrFail((int) $filters['forecast_lgu'])
                : null;
            $provincialOverview = [
                'province' => $membership->organization->province->name,
                'forecast' => $selected ? [
                    'lgu' => $selected->name,
                    'runs' => $registry->recentRuns($government->offices(), $selected->id, 'visits'),
                ] : null,
                'lgus' => $government->lgus()->orderBy('name')->withExists([
                    'organizations as has_verified_office' => fn ($query) => $query->available()->where('type', OrganizationType::Lgu),
                ])->get()->map(fn (Lgu $lgu) => [
                    'id' => $lgu->id,
                    'name' => $lgu->name,
                    'classification' => $lgu->classification->value,
                    'hasVerifiedOffice' => (bool) $lgu->getAttribute('has_verified_office'),
                ]),
            ];
        }

        return Inertia::render('dashboard', [
            'enterpriseActivity' => $activity,
            'lguOverview' => $lguOverview,
            'provincialOverview' => $provincialOverview,
            'websiteTraffic' => fn () => $membership && Gate::allows('manage-accounts')
                ? $traffic->week(is_string($request->query('week')) ? $request->query('week') : null)
                : null,
        ]);
    }
}
