<?php

namespace App\Http\Controllers;

use App\Events\ReservationUpdated;
use App\Http\Requests\SaveEnterprisePageRequest;
use App\Models\EnterpriseOffer;
use App\Models\EnterpriseOfferPhoto;
use App\Models\EnterpriseReservation;
use App\Models\Organization;
use App\Services\EnterprisePages;
use App\Services\EnterpriseReservations;
use App\Services\OrganizationContext;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class EnterpriseOfferController extends Controller
{
    public function index(Request $request, EnterpriseReservations $bookings, EnterprisePages $pages): Response
    {
        $organization = $bookings->owner();
        $section = $request->query('section', 'rooms');
        abort_unless(in_array($section, ['rooms', 'services', 'reservations'], true), 404);
        $page = $section === 'services' ? $pages->page($organization) : null;

        // Reservation props refresh live when a tourist books or cancels (see ReservationUpdated).
        $live = new PrivateChannel(ReservationUpdated::enterpriseChannel($organization->id));

        return Inertia::render('enterprise/offers', [
            'section' => $section,
            'pendingReservations' => Inertia::live(fn () => $bookings->pendingCount($organization->id),
                ReservationUpdated::class, $live),
            'offers' => fn () => $section === 'rooms' ? $this->offers($organization, 'enterprise.offers.photo') : null,
            'photoLimit' => EnterpriseOffer::PHOTO_LIMIT,
            'services' => $page?->content['services'] ?? [],
            'serviceVersion' => $page->version ?? 0,
            'publicUrl' => fn () => $this->publicUrl($organization, $pages),
            'reservations' => Inertia::live(fn () => $section === 'reservations' ? $this->reservations($organization) : null, ReservationUpdated::class, $live),
        ]);
    }

    public function indexMobile(EnterpriseReservations $bookings, EnterprisePages $pages): JsonResponse
    {
        $organization = $bookings->owner();
        $page = $pages->page($organization);

        return response()->json([
            'pendingReservations' => $bookings->pendingCount($organization->id),
            'offers' => $this->offers($organization, 'mobile.enterprise.offers.photo', absolute: false),
            'photoLimit' => EnterpriseOffer::PHOTO_LIMIT,
            'services' => $page?->content['services'] ?? [],
            'serviceVersion' => $page->version ?? 0,
            'publicUrl' => $this->publicUrl($organization, $pages, absolute: false),
            'reservations' => $this->reservations($organization),
        ]);
    }

    /** @return LengthAwarePaginator<int, non-empty-array<string, mixed>> */
    private function offers(Organization $organization, string $photoRoute, bool $absolute = true): LengthAwarePaginator
    {
        return EnterpriseOffer::query()->where('organization_id', $organization->id)->with('photos:id,enterprise_offer_id')->latest('id')
            ->paginate(15, [...EnterpriseOffer::DETAILS, 'units', 'is_active'], 'offers_page')->withQueryString()
            ->through(fn (EnterpriseOffer $offer) => $this->managedOffer($offer, $photoRoute, $absolute));
    }

    /** @return non-empty-array<string, mixed> */
    private function managedOffer(EnterpriseOffer $offer, string $photoRoute, bool $absolute): array
    {
        return [
            ...$offer->only([...EnterpriseOffer::DETAILS, 'units', 'is_active']),
            'photos' => $offer->photos->map(fn ($photo) => ['id' => $photo->id, 'url' => route($photoRoute, $photo, $absolute)]),
        ];
    }

    /** @return LengthAwarePaginator<int, non-empty-array<string, mixed>> */
    private function reservations(Organization $organization): LengthAwarePaginator
    {
        return EnterpriseReservation::query()->forEnterprise($organization->id)->with('tourist.user:id,name')
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")->latest('id')->paginate(15)->withQueryString()
            ->through(fn (EnterpriseReservation $reservation) => [
                ...TouristReservationController::summary($reservation),
                'guest' => $reservation->tourist?->user?->name,
            ]);
    }

    private function publicUrl(Organization $organization, EnterprisePages $pages, bool $absolute = true): string
    {
        $slug = $pages->publishedSlug($organization);

        return ($slug === null
            ? route('tourism.enterprise-profile', $organization->enterpriseApplication, $absolute)
            : route('tourism.business', $slug, $absolute)).'#reservation-offers';
    }

    public function saveServices(Request $request, EnterpriseReservations $bookings, EnterprisePages $pages): RedirectResponse
    {
        $this->applyServices($request, $bookings, $pages);

        return to_route('enterprise.offers.index', ['section' => 'services'])->with('success', 'Services updated.');
    }

    public function saveServicesMobile(Request $request, EnterpriseReservations $bookings, EnterprisePages $pages): HttpResponse
    {
        $this->applyServices($request, $bookings, $pages);

        return response()->noContent();
    }

    private function applyServices(Request $request, EnterpriseReservations $bookings, EnterprisePages $pages): void
    {
        $organization = $bookings->owner();
        $data = $request->validate(['version' => ['required', 'integer', 'min:0'], ...SaveEnterprisePageRequest::serviceRules()]);
        $pages->update($request->user(), $organization, ['services' => $data['services']], (int) $data['version'], merge: true);
    }

    public function store(Request $request, EnterpriseReservations $bookings): RedirectResponse
    {
        $bookings->saveOffer($bookings->owner(), $this->validated($request));

        return back()->with('success', 'Offer added.');
    }

    public function storeMobile(Request $request, EnterpriseReservations $bookings): HttpResponse
    {
        $bookings->saveOffer($bookings->owner(), $this->validated($request));

        return response()->noContent();
    }

    public function update(Request $request, EnterpriseOffer $offer, EnterpriseReservations $bookings): RedirectResponse
    {
        $bookings->saveOffer($bookings->owner(), $this->validated($request), $offer);

        return back()->with('success', 'Offer updated.');
    }

    public function updateMobile(Request $request, EnterpriseOffer $offer, EnterpriseReservations $bookings): HttpResponse
    {
        $bookings->saveOffer($bookings->owner(), $this->validated($request), $offer);

        return response()->noContent();
    }

    public function destroy(EnterpriseOffer $offer, EnterpriseReservations $bookings): RedirectResponse
    {
        $bookings->deleteOffer($bookings->owner(), $offer);

        return back()->with('success', 'Room or offer deleted.');
    }

    public function destroyMobile(EnterpriseOffer $offer, EnterpriseReservations $bookings): HttpResponse
    {
        $bookings->deleteOffer($bookings->owner(), $offer);

        return response()->noContent();
    }

    public function decide(Request $request, EnterpriseReservation $reservation, EnterpriseReservations $bookings): RedirectResponse
    {
        $this->applyDecision($request, $reservation, $bookings);

        return back()->with('success', 'Reservation updated.');
    }

    public function decideMobile(Request $request, EnterpriseReservation $reservation, EnterpriseReservations $bookings): HttpResponse
    {
        $this->applyDecision($request, $reservation, $bookings);

        return response()->noContent();
    }

    private function applyDecision(Request $request, EnterpriseReservation $reservation, EnterpriseReservations $bookings): void
    {
        $organization = $bookings->owner();
        $data = $request->validate(['status' => ['required', Rule::in(['confirmed', 'declined', 'cancelled'])]]);
        $bookings->decide($organization, $reservation, $data['status']);
    }

    public function photo(int $photo, OrganizationContext $context): HttpResponse
    {
        $membership = $context->membership();
        abort_unless($membership && $context->canRecordGuestVisits($membership), 403);

        return EnterpriseOfferPhoto::query()->whereHas('offer', fn ($query) => $query->where('organization_id', $membership->organization_id))
            ->findOrFail($photo)->image();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'kind' => ['required', Rule::in(['nightly', 'day_use'])],
            'description' => ['nullable', 'string', 'max:2000'],
            'bed_setup' => ['nullable', 'string', 'max:160'],
            'area_sqm' => ['nullable', 'integer', 'between:1,10000'],
            'amenities' => ['nullable', 'string', 'max:1000'],
            'photos' => ['sometimes', 'array', 'list', 'max:'.EnterpriseOffer::PHOTO_LIMIT],
            'photos.*' => ['required', File::image()->max(1024)->dimensions(Rule::dimensions()->maxWidth(2400)->maxHeight(1800)), 'mimes:jpg,jpeg,png,webp'],
            'remove_photos' => ['sometimes', 'array', 'list', 'max:'.EnterpriseOffer::PHOTO_LIMIT],
            'remove_photos.*' => ['required', 'integer', 'min:1', 'distinct'],
            'price' => ['required', 'numeric', 'decimal:0,2', 'between:0,99999999.99'],
            'capacity' => ['required', 'integer', 'between:1,100'],
            'units' => ['required', 'integer', 'between:1,1000'],
            'is_active' => ['required', 'boolean'],
        ]);
    }
}
