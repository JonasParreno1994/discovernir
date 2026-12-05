<?php

namespace App\Http\Controllers;

use App\Enums\CatalogKind;
use App\Enums\LguTourismEntryKind;
use App\Enums\OrganizationType;
use App\Http\Resources\LguTourismEntryResource;
use App\Http\Resources\PublicListingResource;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\EnterpriseApplication;
use App\Models\EnterpriseOffer;
use App\Models\EnterpriseOfferPhoto;
use App\Models\EnterprisePagePhoto;
use App\Models\LguTourismEntry;
use App\Models\Organization;
use App\Models\Region;
use App\Services\CatalogQueries;
use App\Services\EnterprisePages;
use App\Services\EnterpriseReservations;
use App\Services\LandingPageDisplay;
use App\Services\LguApplications;
use Illuminate\Foundation\Vite;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PublicTourismController extends Controller
{
    public function index(LguApplications $applications): Response
    {
        return Inertia::render('welcome', $this->explorerOptions($applications, CatalogKind::Attraction));
    }

    public function landing(LandingPageDisplay $display, LguApplications $applications): JsonResponse
    {
        return response()->json([
            ...$this->explorerOptions($applications, CatalogKind::Attraction),
            'display' => $display->settings(),
            'links' => [
                'map' => route('tourism.map', absolute: false),
                'explore' => route('tourism.explore', absolute: false),
            ],
        ]);
    }

    public function map(Request $request, LguApplications $applications): Response
    {
        $this->useReachableAssets($request);

        return Inertia::render('tourism/map', $this->explorerOptions($applications, null));
    }

    private function useReachableAssets(Request $request): void
    {
        $loopback = ['localhost', '127.0.0.1', '[::1]'];
        if (! app()->isLocal() || in_array($request->getHost(), $loopback, true)) {
            return;
        }

        $vite = app(Vite::class);
        if ($vite->isRunningHot() && is_file(public_path('build/manifest.json'))) {
            $devHost = parse_url(trim((string) file_get_contents($vite->hotFile())), PHP_URL_HOST);
            if (in_array($devHost, $loopback, true)) {
                // Browsers on the local network cannot load Vite from this machine's loopback address.
                $vite->useHotFile(storage_path('framework/vite-lan.hot'));
            }
        }

    }

    public function explore(Request $request, LguApplications $applications, CatalogQueries $queries, LguGalleryController $gallery, EnterprisePages $pages): Response
    {
        $geography = $applications->geography();
        $province = $geography['provinces']->first(fn ($province) => (string) $province->id === $request->query('province'));
        $lgu = $geography['lgus']->first(fn ($lgu) => (string) $lgu->id === $request->query('lgu')
            && ($province === null || $province->id === $lgu->province_id));

        return Inertia::render('tourism/explore', [
            ...$geography,
            'selectedProvince' => $province?->id,
            'selectedLgu' => $lgu,
            'photos' => $lgu ? $gallery->forLgu($lgu->id) : [],
            'results' => $lgu ? $this->addressResults($request, $queries, $pages, $lgu->id) : null,
        ]);
    }

    /** @return array<string, mixed> */
    private function addressResults(Request $request, CatalogQueries $queries, EnterprisePages $pages, int $lguId): array
    {
        $listings = fn (CatalogKind $kind, string $page) => $queries->publicQuery($kind, ['lgu_id' => $lguId])
            ->paginate(12, pageName: $page)->withQueryString()
            ->through(fn (CatalogListing $listing) => (new PublicListingResource($listing))->resolve($request));

        $entries = LguTourismEntry::query()->where('is_public', true)
            ->whereHas('organization', fn ($query) => $query->available()->where('type', OrganizationType::Lgu)->where('lgu_id', $lguId));
        $publicEntry = fn (LguTourismEntry $entry) => (new LguTourismEntryResource($entry))->resolve($request);

        return [
            'attractions' => $listings(CatalogKind::Attraction, 'attractions_page'),
            'enterprises' => $this->accommodations($request, $queries, $pages, $lguId),
            'activities' => (clone $entries)->where('kind', '!=', LguTourismEntryKind::Product)
                ->orderByRaw('case when coalesce(end_date, start_date) >= ? then 0 else 1 end', [today('Asia/Manila')->toDateString()])
                ->orderBy('start_date')->orderBy('start_time')->orderBy('id')
                ->paginate(12, pageName: 'activities_page')->withQueryString()->through($publicEntry),
            'products' => $entries->where('kind', LguTourismEntryKind::Product)->orderBy('title')->orderBy('id')
                ->paginate(12, pageName: 'products_page')->withQueryString()->through($publicEntry),
        ];
    }

    /** @return LengthAwarePaginator<int, array<string, mixed>> */
    private function accommodations(Request $request, CatalogQueries $queries, EnterprisePages $pages, int $lguId): LengthAwarePaginator
    {
        $registrations = EnterpriseApplication::query()->publicApproved()->where('lgu_id', $lguId)
            ->orderBy('trade_name')->orderBy('id')
            ->paginate(12, ['id', 'reference', 'trade_name', 'address', 'organization_id', 'directory_listing_id'], 'enterprises_page')->withQueryString();

        $listings = $queries->publicQuery(CatalogKind::Enterprise, ['lgu_id' => $lguId])
            ->where(fn ($query) => $query->whereIn('organization_id', $registrations->pluck('organization_id'))
                ->orWhereIn('id', $registrations->pluck('directory_listing_id')->filter()))
            ->get();
        $byId = $listings->keyBy('id');
        $byOrganization = $listings->groupBy('organization_id');
        $covers = $pages->visibleCovers($registrations->pluck('organization_id'));

        return $registrations->through(function (EnterpriseApplication $registration) use ($request, $byId, $byOrganization, $covers) {
            $listing = $byId->get($registration->directory_listing_id) ?? $byOrganization->get($registration->organization_id)?->first();

            return $this->accommodation($request, $registration, $listing, $covers->get($registration->organization_id));
        });
    }

    /** @return array<string, mixed> */
    private function accommodation(Request $request, EnterpriseApplication $registration, ?CatalogListing $listing, ?EnterprisePagePhoto $cover): array
    {
        return [
            'id' => $registration->id,
            'title' => $registration->trade_name,
            'address' => $registration->address,
            'profile_url' => $listing
                ? route('tourism.business', $listing->slug)
                : route('tourism.enterprise-profile', $registration->reference),
            'listing' => $listing ? (new PublicListingResource($listing))->resolve($request) : null,
            'cover' => $cover ? [
                'url' => $listing
                    ? route('tourism.business-photo', ['slug' => $listing->slug, 'photo' => $cover->reference])
                    : route('tourism.accommodation-cover', ['organization' => $registration->organization_id, 'photo' => $cover->reference]),
                'alt_text' => $cover->alt_text,
            ] : null,
        ];
    }

    /** @return array<string,mixed> */
    private function explorerOptions(LguApplications $applications, ?CatalogKind $kind): array
    {
        return [
            ...$applications->geography(),
            'regionId' => Region::query()->where('psgc_code', LguApplications::REGION_CODE)->value('id'),
            'categories' => CatalogCategory::query()->when($kind !== null, fn ($categories) => $categories->where('kind', $kind))
                ->where(fn ($categories) => $categories->where('is_active', true)
                    ->orWhereHas('revisions', fn ($revisions) => $revisions->whereHas('listing', fn ($listings) => $listings
                        ->publicApproved()->whereColumn('published_revision_id', 'catalog_revisions.id'))))
                ->orderBy('name')->get(['name', 'slug'])->unique('slug')->values(),
        ];
    }

    public function enterpriseProfile(Request $request, string $reference, EnterprisePages $pages): Response|RedirectResponse
    {
        $registration = EnterpriseApplication::query()->publicApproved()->where('reference', $reference)
            ->with(['organization', 'lgu:id,name'])->firstOrFail();

        $slug = $pages->publishedSlug($registration->organization);
        if ($slug !== null) {
            return to_route('tourism.business', $slug);
        }

        $this->useReachableAssets($request);

        return Inertia::render('tourism/destination', [
            'destination' => [
                'title' => $registration->trade_name,
                'kind' => CatalogKind::Enterprise->value,
                'lgu' => $registration->lgu->only(['id', 'name']),
                'address' => $registration->address,
                'category' => ['name' => $registration->establishment_type],
                'latitude' => null,
                'longitude' => null,
                'photos' => [],
            ],
            'accommodationsUrl' => $this->accommodationsUrl($registration->lgu_id),
            'enterprisePage' => null,
            'enterprisePhotos' => [],
            'offers' => $this->offers($registration->organization, fn ($photo) => route('tourism.profile-offer-photo', [$reference, $photo])),
            'reservationUrl' => route('tourism.profile-reserve', $reference),
            'canReserve' => (bool) $request->user()?->touristProfile()->exists(),
            'today' => today('Asia/Manila')->toDateString(),
        ]);
    }

    private function accommodationsUrl(int $lguId): string
    {
        return route('tourism.explore', ['lgu' => $lguId]).'#accommodations';
    }

    public function show(Request $request, string $slug, string $kind, CatalogQueries $queries, EnterpriseReservations $bookings, EnterprisePages $pages): Response
    {
        $listing = $queries->publicListing(CatalogKind::from($kind), $slug);
        if ($listing->kind === CatalogKind::Enterprise) {
            $this->useReachableAssets($request);
        }
        $enterprise = $listing->kind === CatalogKind::Enterprise ? $listing->approvedEnterpriseOrganization() : null;
        $organization = $enterprise ? $bookings->listingOrganization($listing) : null;
        $content = $enterprise ? $pages->page($enterprise)?->content : null;

        return Inertia::render('tourism/destination', [
            'destination' => (new PublicListingResource($listing))->resolve($request),
            'accommodationsUrl' => $enterprise ? $this->accommodationsUrl($listing->lgu_id) : null,
            'enterprisePage' => $content,
            'enterprisePhotos' => $enterprise && ($content['show_gallery'] ?? true)
                ? $pages->gallery($enterprise, fn ($photo) => route('tourism.business-photo', ['slug' => $slug, 'photo' => $photo])) : [],
            'offers' => $organization ? $this->offers($organization, fn ($photo) => route('tourism.offer-photo', [$slug, $photo])) : [],
            'reservationUrl' => $organization ? route('tourism.reserve', $slug) : null,
            'canReserve' => $organization !== null && (bool) $request->user()?->touristProfile()->exists(),
            'today' => today('Asia/Manila')->toDateString(),
        ]);
    }

    /**
     * @param  callable(int): string  $photoUrl
     * @return array<int, array<string, mixed>>
     */
    private function offers(Organization $organization, callable $photoUrl): array
    {
        return EnterpriseReservations::publicOffers($organization)->map(fn (EnterpriseOffer $offer) => [
            ...$offer->only(EnterpriseOffer::DETAILS),
            'photos' => $offer->photos->map(fn ($photo) => ['id' => $photo->id, 'url' => $photoUrl($photo->id)]),
        ])->values()->all();
    }

    public function enterprisePhoto(string $slug, string $photo, CatalogQueries $queries, EnterprisePages $pages): HttpResponse
    {
        $listing = $queries->publicListing(CatalogKind::Enterprise, $slug);
        $enterprise = $listing->approvedEnterpriseOrganization();
        abort_unless($enterprise && ($pages->page($enterprise)?->content['show_gallery'] ?? true), 404);

        return $pages->photo($enterprise, $photo);
    }

    public function offerPhoto(string $slug, int $photo, CatalogQueries $queries, EnterpriseReservations $bookings): HttpResponse
    {
        $organization = $bookings->listingOrganization($queries->publicListing(CatalogKind::Enterprise, $slug));
        abort_unless($organization !== null, 404);

        return $this->offerImage($organization->id, $photo);
    }

    public function profileOfferPhoto(string $reference, int $photo, EnterprisePages $pages): HttpResponse
    {
        return $this->offerImage($pages->unlistedProfileOrganization($reference)->id, $photo);
    }

    private function offerImage(int $organizationId, int $photo): HttpResponse
    {
        return EnterpriseOfferPhoto::query()
            ->whereHas('offer', fn ($query) => $query->where('organization_id', $organizationId)->where('is_active', true))
            ->findOrFail($photo)->image();
    }

    public function accommodationCover(int $organization, string $photo, EnterprisePages $pages): HttpResponse
    {
        $enterprise = $pages->organizations()->findOrFail($organization);
        $cover = $pages->visibleCovers(collect([$enterprise->id]))->get($enterprise->id);
        abort_unless($cover?->reference === $photo, 404);

        return $pages->photo($enterprise, $photo);
    }
}
