<?php

namespace App\Http\Controllers;

use App\Enums\AccountStatus;
use App\Models\Organization;
use App\Models\TouristProfile;
use App\Models\TouristVisit;
use App\Services\EnterpriseGuestActivity;
use App\Services\OrganizationContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EnterpriseGuestVisitController extends Controller
{
    public function index(OrganizationContext $context, EnterpriseGuestActivity $activity): Response
    {
        return Inertia::render('enterprise/guest-visits', $this->register($this->enterprise($context), $activity));
    }

    public function indexMobile(OrganizationContext $context, EnterpriseGuestActivity $activity): JsonResponse
    {
        return response()->json($this->register($this->enterprise($context), $activity));
    }

    public function arrivalSummary(OrganizationContext $context, EnterpriseGuestActivity $activity): Response
    {
        $enterprise = $this->enterprise($context);

        return Inertia::render('enterprise/arrival-summary', [
            'enterprise' => $enterprise->name,
            'arrivals' => $this->paginatedArrivals($activity->dailyArrivals($enterprise->id)),
        ]);
    }

    public function arrivalSummaryMobile(OrganizationContext $context, EnterpriseGuestActivity $activity): JsonResponse
    {
        $enterprise = $this->enterprise($context);

        return response()->json(['arrivals' => $this->paginatedArrivals($activity->dailyArrivals($enterprise->id))]);
    }

    public function exportArrivalSummary(OrganizationContext $context, EnterpriseGuestActivity $activity): StreamedResponse
    {
        $enterprise = $this->enterprise($context);
        $arrivals = $activity->dailyArrivals($enterprise->id);

        return response()->streamDownload(function () use ($arrivals): void {
            $output = fopen('php://output', 'wb');
            if ($output === false) {
                throw new \RuntimeException('Could not open the CSV output stream.');
            }

            try {
                fputcsv($output, ['Year-Month-Day', 'Number of Tourist Arrivals'], escape: '', eol: "\r\n");
                foreach ($arrivals->cursor() as $visit) {
                    fputcsv($output, $this->arrivalRow($visit), escape: '', eol: "\r\n");
                }
            } finally {
                fclose($output);
            }
        }, 'tourist-arrival-summary.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * @param  Builder<TouristVisit>  $arrivals
     * @return LengthAwarePaginator<int, array{date: string, total: int}>
     */
    private function paginatedArrivals(Builder $arrivals): LengthAwarePaginator
    {
        return $arrivals->paginate(25)->through($this->arrivalRow(...));
    }

    /** @return array{date: string, total: int} */
    private function arrivalRow(TouristVisit $visit): array
    {
        return ['date' => (string) $visit->getAttribute('visit_date'), 'total' => (int) $visit->getAttribute('total')];
    }

    /** @return array<string, mixed> */
    private function register(Organization $enterprise, EnterpriseGuestActivity $activity): array
    {
        $arrivals = $activity->totals($enterprise->id, today('Asia/Manila')->toDateString());
        $visits = TouristVisit::query()->where('organization_id', $enterprise->id)
            ->with('tourist.user:id,name')->orderByDesc('id')->paginate(25)
            ->through(fn (TouristVisit $visit) => [
                'id' => $visit->id,
                'guest' => $visit->guest_name ?? $visit->tourist->user->name,
                'origin' => $visit->origin,
                'partySize' => (int) $visit->party_size,
                'companionNames' => $visit->companion_names,
                'visitType' => $visit->visit_type,
                'visitedAt' => $visit->visited_at->setTimezone('Asia/Manila')->format('M j, Y g:i A'),
                'checkedOutAt' => $visit->checked_out_at?->setTimezone('Asia/Manila')->format('M j, Y g:i A'),
            ]);

        return [
            'enterprise' => $enterprise->name,
            'arrivals' => ['today' => $arrivals['today'], 'total' => $arrivals['total']],
            'visits' => $visits,
        ];
    }

    public function store(Request $request, OrganizationContext $context): RedirectResponse
    {
        $message = $this->recordVisit($request, $this->enterprise($context));

        return to_route('enterprise.guest-visits.index')->with('success', $message);
    }

    public function storeMobile(Request $request, OrganizationContext $context): JsonResponse
    {
        return response()->json(['message' => $this->recordVisit($request, $this->enterprise($context))]);
    }

    private function recordVisit(Request $request, Organization $enterprise): string
    {
        $data = $request->validate([
            'code' => ['required', 'uuid:4'],
            'visit_type' => ['sometimes', 'required', 'in:overnight,day_tour'],
            'party_size' => ['nullable', 'integer', 'between:1,1000'],
        ]);

        return DB::transaction(function () use ($enterprise, $request, $data) {
            $tourist = TouristProfile::query()->where('visit_code', $data['code'])->whereNotNull('origin')
                ->whereHas('user', fn ($query) => $query->where('status', AccountStatus::Active)->whereNotNull('email_verified_at'))
                ->with('user:id,name')->lockForUpdate()->first();
            if (! $tourist) {
                throw ValidationException::withMessages(['code' => 'This code does not belong to an active tourist with a verified email address.']);
            }

            $now = now('Asia/Manila');
            $visitDate = $now->toDateString();
            $previous = TouristVisit::query()->where('organization_id', $enterprise->id)->where('tourist_profile_id', $tourist->id)
                ->where(fn ($query) => $query->where('visit_date', $visitDate)
                    ->orWhere(fn ($query) => $query->where('visit_type', 'overnight')->whereNull('checked_out_at')))
                ->latest('id')->first(['visit_date']);
            if ($previous) {
                return $previous->visit_date === $visitDate
                    ? 'This guest already checked in today.'
                    : 'This guest is already checked in for an overnight stay.';
            }

            $tripId = $tourist->tripOn($visitDate);
            $companions = $tripId !== null
                ? $tourist->trips()->findOrFail($tripId)->companions
                : ($tourist->trips()->exists() ? [] : $tourist->companions);
            $companionNames = array_column($companions ?? [], 'name');
            $registeredPartySize = 1 + count($companionNames);
            $partySize = $data['party_size'] ?? $registeredPartySize;
            if ($partySize < $registeredPartySize) {
                throw ValidationException::withMessages(['party_size' => "Enter at least {$registeredPartySize} guests to include the registered companions."]);
            }

            TouristVisit::query()->create([
                'organization_id' => $enterprise->id,
                'tourist_profile_id' => $tourist->id,
                'tourist_trip_id' => $tripId,
                'visit_date' => $visitDate,
                'visited_at' => $now->utc(),
                'recorded_by' => $request->user()->id,
                'guest_name' => $tourist->user->name,
                'origin' => $tourist->origin,
                'companion_names' => $companionNames,
                'party_size' => $partySize,
                'visit_type' => $data['visit_type'] ?? 'day_tour',
            ]);

            return 'Guest check-in recorded.';
        });

    }

    public function checkout(int $visit, OrganizationContext $context): RedirectResponse
    {
        return back()->with('success', $this->recordCheckout($visit, $this->enterprise($context)));
    }

    public function checkoutMobile(int $visit, OrganizationContext $context): JsonResponse
    {
        return response()->json(['message' => $this->recordCheckout($visit, $this->enterprise($context))]);
    }

    private function recordCheckout(int $visit, Organization $enterprise): string
    {
        $visits = TouristVisit::query()->where('organization_id', $enterprise->id)->whereKey($visit)->whereNotNull('visit_type');
        $visits->firstOrFail(['id']);
        $updated = $visits->whereNull('checked_out_at')->update(['checked_out_at' => now()->utc()]);

        return $updated ? 'Guest checkout recorded.' : 'This guest has already checked out.';
    }

    private function enterprise(OrganizationContext $context): Organization
    {
        $membership = $context->membership();
        abort_unless($context->canRecordGuestVisits($membership), 403);

        return $membership->organization;
    }
}
