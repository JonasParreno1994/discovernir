<?php

namespace App\Http\Controllers;

use App\Enums\CatalogKind;
use App\Events\ReservationUpdated;
use App\Models\EnterpriseReservation;
use App\Models\Organization;
use App\Models\TouristProfile;
use App\Services\CatalogQueries;
use App\Services\EnterprisePages;
use App\Services\EnterpriseReservations;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class TouristReservationController extends Controller
{
    public function index(Request $request): Response
    {
        $tourist = $this->tourist($request);

        return Inertia::render('tourist/reservations', [
            'today' => today('Asia/Manila')->toDateString(),
            // Refreshes live when the business confirms, declines or cancels (see ReservationUpdated).
            'reservations' => Inertia::live(fn () => $this->reservations($tourist), ReservationUpdated::class, new PrivateChannel(ReservationUpdated::touristChannel($tourist->id))),
        ]);
    }

    public function indexMobile(Request $request): JsonResponse
    {
        $today = today('Asia/Manila')->toDateString();

        return response()->json([
            'today' => $today,
            'reservations' => $this->reservations($this->tourist($request), $today),
        ]);
    }

    /** @return LengthAwarePaginator<int, non-empty-array<string, mixed>> */
    private function reservations(TouristProfile $tourist, ?string $cancellationDate = null): LengthAwarePaginator
    {
        return EnterpriseReservation::query()->where('tourist_profile_id', $tourist->id)
            ->with('offer.organization:id,name')->latest('id')->paginate(20)->through(fn (EnterpriseReservation $reservation) => [
                ...self::summary($reservation),
                'business' => $reservation->offer->organization->name,
                ...($cancellationDate === null ? [] : ['can_cancel' => $reservation->canBeCancelledByTourist($cancellationDate)]),
            ]);
    }

    public function store(Request $request, string $slug, CatalogQueries $catalog, EnterpriseReservations $bookings): RedirectResponse
    {
        $this->reserveListing($request, $slug, $catalog, $bookings);

        return $this->reserved();
    }

    public function storeMobile(Request $request, string $slug, CatalogQueries $catalog, EnterpriseReservations $bookings): HttpResponse
    {
        $this->reserveListing($request, $slug, $catalog, $bookings);

        return response()->noContent();
    }

    public function storeForProfile(Request $request, string $reference, EnterprisePages $pages, EnterpriseReservations $bookings): RedirectResponse
    {
        $this->reserve($request, $pages->unlistedProfileOrganization($reference), $bookings);

        return $this->reserved();
    }

    public function offersMobile(string $slug, CatalogQueries $catalog, EnterpriseReservations $bookings): JsonResponse
    {
        $organization = $bookings->listingOrganization($catalog->publicListing(CatalogKind::Enterprise, $slug));
        $offers = $organization ? $bookings::publicOffers($organization)->map(fn ($offer) => [
            ...$offer->only($offer::DETAILS),
            'photos' => $offer->photos->map(fn ($photo) => route('tourism.offer-photo', [$slug, $photo->id])),
        ])->values() : [];

        return response()->json(['today' => today('Asia/Manila')->toDateString(), 'offers' => $offers]);
    }

    private function reserveListing(Request $request, string $slug, CatalogQueries $catalog, EnterpriseReservations $bookings): void
    {
        $organization = $bookings->listingOrganization($catalog->publicListing(CatalogKind::Enterprise, $slug));
        abort_unless($organization !== null, 404);
        $this->reserve($request, $organization, $bookings);
    }

    private function reserve(Request $request, Organization $organization, EnterpriseReservations $bookings): void
    {
        $tourist = $this->tourist($request);
        $today = today('Asia/Manila');
        $data = $request->validate([
            'offer_id' => ['required', 'integer', 'min:1'],
            'starts_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:'.$today->toDateString()],
            'ends_on' => ['nullable', 'date_format:Y-m-d'],
            'units' => ['required', 'integer', 'between:1,1000'],
            'guests' => ['required', 'integer', 'between:1,1000'],
        ]);
        $bookings->reserve($organization, $tourist, $data);
    }

    private function reserved(): RedirectResponse
    {
        return to_route('tourist.reservations.index')->with('success', 'Reservation requested. The enterprise will review it.');
    }

    public function cancel(Request $request, EnterpriseReservation $reservation, EnterpriseReservations $bookings): RedirectResponse
    {
        $bookings->cancel($this->tourist($request), $reservation);

        return back()->with('success', 'Reservation cancelled.');
    }

    public function cancelMobile(Request $request, EnterpriseReservation $reservation, EnterpriseReservations $bookings): HttpResponse
    {
        $bookings->cancel($this->tourist($request), $reservation);

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    public static function summary(EnterpriseReservation $reservation): array
    {
        return [
            ...$reservation->only(['reference', 'offer_name', 'offer_kind', 'units', 'guests', 'total', 'status']),
            'starts_on' => $reservation->starts_on->toDateString(),
            'ends_on' => $reservation->ends_on->toDateString(),
        ];
    }

    private function tourist(Request $request): TouristProfile
    {
        $tourist = $request->user()->touristProfile()->first();
        abort_unless($tourist !== null, 403);

        return $tourist;
    }
}
