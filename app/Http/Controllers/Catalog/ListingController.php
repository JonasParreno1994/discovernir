<?php

namespace App\Http\Controllers\Catalog;

use App\Enums\CatalogKind;
use App\Enums\RevisionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreListingRequest;
use App\Http\Requests\Catalog\UpdateListingRequest;
use App\Models\CatalogListing;
use App\Models\EnterpriseOffer;
use App\Models\Organization;
use App\Policies\CatalogListingPolicy;
use App\Services\CatalogPhotos;
use App\Services\CatalogQueries;
use App\Services\CatalogWriter;
use App\Services\EnterprisePages;
use App\Services\OrganizationContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class ListingController extends Controller
{
    public function index(Request $request, string $kind, OrganizationContext $context, EnterprisePages $pages, CatalogListingPolicy $policy): Response
    {
        $type = CatalogKind::from($kind);
        Gate::authorize('viewAny', [CatalogListing::class, $type]);
        $search = mb_substr($request->string('search')->toString(), 0, 100);
        $membership = $context->membership();
        $enterprise = $type === CatalogKind::Enterprise && $membership && $context->canRecordGuestVisits($membership)
            ? $membership->organization : null;
        $listings = $this->listings($context, $type, $search);

        if ($type === CatalogKind::Attraction) {
            $role = $membership?->role;
            $canDelete = $policy->mayDelete($role);
            $listings->getCollection()->load('media:id,listing_id,alt_text');
            $listings->through(function (CatalogListing $listing) use ($policy, $request, $role, $canDelete) {
                $revision = $listing->latestRevision;
                $media = $listing->media->keyBy('id');
                $mediaIds = $revision?->data['media_ids'] ?? [];
                $photo = collect(is_array($mediaIds) ? array_values($mediaIds) : [])->map(fn ($id) => $media->get($id))->first(fn ($item) => $item !== null);

                return $listing->unsetRelation('media')->setAttribute('thumbnail', $photo ? [
                    'url' => route('catalog.media.show', $photo, absolute: false),
                    'alt_text' => $photo->alt_text,
                ] : null)->setAttribute('actions', [
                    'edit' => $revision !== null && $revision->status !== RevisionStatus::Submitted
                        && $policy->mayUpdate($request->user(), $listing, $role),
                    'delete' => $revision !== null && $canDelete,
                ]);
            });
        }

        return Inertia::render('catalog/index', ['kind' => $kind, 'search' => $search,
            'enterpriseCatalog' => $enterprise && ! $context->hasEnterpriseApplicationApproval()
                ? $this->enterpriseOfferings($enterprise, $pages, 'enterprise.offers.photo') : null,
            'listings' => $listings]);
    }

    public function indexMobile(Request $request, OrganizationContext $context, EnterprisePages $pages): JsonResponse
    {
        Gate::forUser($request->user())->authorize('viewAny', [CatalogListing::class, CatalogKind::Enterprise]);
        $search = mb_substr($request->string('search')->toString(), 0, 100);
        $membership = $context->membership();

        return response()->json([
            'listings' => $this->listings($context, CatalogKind::Enterprise, $search),
            'enterpriseCatalog' => $membership && $context->canRecordGuestVisits($membership) && ! $context->hasEnterpriseApplicationApproval()
                ? $this->enterpriseOfferings($membership->organization, $pages, 'mobile.enterprise.offers.photo', absolute: false) : null,
        ]);
    }

    /** @return LengthAwarePaginator<int, CatalogListing> */
    private function listings(OrganizationContext $context, CatalogKind $type, string $search): LengthAwarePaginator
    {
        return CatalogListing::query()->forContext($context)->where('kind', $type)->with('latestRevision')
            ->when($search !== '', fn ($q) => $q->whereHas('latestRevision', fn ($r) => $r->where('title', 'ilike', '%'.$search.'%')))
            ->orderByDesc('id')->paginate(20)->withQueryString();
    }

    /** @return array<string, mixed> */
    private function enterpriseOfferings(Organization $enterprise, EnterprisePages $pages, string $photoRoute, bool $absolute = true): array
    {
        return [
            'offers' => EnterpriseOffer::query()->where('organization_id', $enterprise->id)
                ->with('photos:id,enterprise_offer_id')->orderBy('kind')->orderBy('name')->orderBy('id')
                ->paginate(12, [...EnterpriseOffer::DETAILS, 'is_active', 'units'], 'offers_page')->withQueryString()
                ->through(fn (EnterpriseOffer $offer) => [
                    ...$offer->only([...EnterpriseOffer::DETAILS, 'is_active', 'units']),
                    'photos' => $offer->photos->take(1)->map(fn ($photo) => ['id' => $photo->id, 'url' => route($photoRoute, $photo, $absolute)]),
                ]),
            'services' => $pages->page($enterprise)?->content['services'] ?? [],
        ];
    }

    public function create(string $kind, CatalogQueries $queries): Response
    {
        $type = CatalogKind::from($kind);
        Gate::authorize('create', [CatalogListing::class, $type]);

        return Inertia::render('catalog/create', ['kind' => $kind, ...$queries->formOptions($type)]);
    }

    public function optionsMobile(Request $request, CatalogQueries $queries): JsonResponse
    {
        Gate::forUser($request->user())->authorize('create', [CatalogListing::class, CatalogKind::Enterprise]);

        return response()->json($queries->formOptions(CatalogKind::Enterprise));
    }

    public function store(StoreListingRequest $request, string $kind, CatalogPhotos $photos): RedirectResponse
    {
        $listing = $photos->createListing($request->user(), CatalogKind::from($kind), $request->validated());

        $message = match (true) {
            $request->boolean('feature_on_landing') => 'Attraction published and featured on the landing page.',
            $request->boolean('publish_now') => 'Attraction published.',
            default => 'Draft created.',
        };

        return to_route('catalog.show', $listing)->with('success', $message);
    }

    public function storeMobile(StoreListingRequest $request, CatalogPhotos $photos): JsonResponse
    {
        $listing = $photos->createListing($request->user(), CatalogKind::Enterprise, $request->validated());

        return response()->json(['id' => $listing->id], 201);
    }

    public function show(int $listing, OrganizationContext $context, CatalogQueries $queries): Response
    {
        $record = CatalogListing::query()->forContext($context)->findOrFail($listing);
        Gate::authorize('view', $record);

        return Inertia::render('catalog/show', [...$queries->detail($record), ...$queries->formOptions($record->kind)]);
    }

    public function showMobile(Request $request, int $listing, OrganizationContext $context, CatalogQueries $queries): JsonResponse
    {
        $user = $request->user();
        $record = CatalogListing::query()->forContext($context)->where('kind', CatalogKind::Enterprise)->findOrFail($listing);
        Gate::forUser($user)->authorize('view', $record);

        return response()->json([
            ...$queries->detail($record, actor: $user, photoRoute: 'mobile.enterprise.catalog.media.show'),
            ...$queries->formOptions(CatalogKind::Enterprise),
        ]);
    }

    public function update(UpdateListingRequest $request, CatalogListing $listing, CatalogWriter $writer): RedirectResponse
    {
        $writer->save($request->user(), $listing->kind, $request->validated(), $listing);

        return to_route('catalog.show', $listing)->with('success', 'Draft saved. Published content remains on its approved version.');
    }

    public function updateMobile(UpdateListingRequest $request, CatalogListing $listing, CatalogWriter $writer): HttpResponse
    {
        abort_unless($listing->kind === CatalogKind::Enterprise, 404);
        $writer->save($request->user(), CatalogKind::Enterprise, $request->validated(), $listing);

        return response()->noContent();
    }
}
