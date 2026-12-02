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
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TouristReservationController extends Controller
{
    public function index(Request $request): Response
    {
        $tourist = $this->tourist($request);

        return Inertia::render('tourist/reservations', [
            'today' => today('Asia/Manila')->toDateString(),
            // Refreshes live when the business confirms, declines or cancels (see ReservationUpdated).
            'reservations' => Inertia::live(fn () => EnterpriseReservation::query()->where('tourist_profile_id', $tourist->id)
                ->with('offer.organization:id,name')->latest('id')->paginate(20)->through(fn ($reservation) => [
                    ...self::summary($reservation),
                    'business' => $reservation->offer->organization->name,
                ]), ReservationUpdated::class, new PrivateChannel(ReservationUpdated::touristChannel($tourist->id))),
        ]);
    }

    public function store(Request $request, string $slug, CatalogQueries $catalog, EnterpriseReservations $bookings): RedirectResponse
    {
        $listing = $catalog->publicListing(CatalogKind::Enterprise, $slug);
        $organization = $bookings->listingOrganization($listing);
        abort_unless($organization !== null, 404);

        return $this->reserve($request, $organization, $bookings);
    }

    public function storeForProfile(Request $request, string $reference, EnterprisePages $pages, EnterpriseReservations $bookings): RedirectResponse
    {
        return $this->reserve($request, $pages->unlistedProfileOrganization($reference), $bookings);
    }

    private function reserve(Request $request, Organization $organization, EnterpriseReservations $bookings): RedirectResponse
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

        return to_route('tourist.reservations.index')->with('success', 'Reservation requested. The enterprise will review it.');
    }

    public function cancel(Request $request, EnterpriseReservation $reservation, EnterpriseReservations $bookings): RedirectResponse
    {
        $bookings->cancel($this->tourist($request), $reservation);

        return back()->with('success', 'Reservation cancelled.');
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
