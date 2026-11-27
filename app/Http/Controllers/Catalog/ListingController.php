<?php

namespace App\Http\Controllers\Catalog;

use App\Enums\CatalogKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreListingRequest;
use App\Http\Requests\Catalog\UpdateListingRequest;
use App\Models\CatalogListing;
use App\Services\CatalogQueries;
use App\Services\CatalogWriter;
use App\Services\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ListingController extends Controller
{
    public function index(Request $request, string $kind, OrganizationContext $context): Response
    {
        $type = CatalogKind::from($kind);
        Gate::authorize('viewAny', [CatalogListing::class, $type]);
        $search = mb_substr($request->string('search')->toString(), 0, 100);

        return Inertia::render('catalog/index', ['kind' => $kind, 'search' => $search,
            'listings' => CatalogListing::query()->forContext($context)->where('kind', $type)->with('latestRevision')
                ->when($search !== '', fn ($q) => $q->whereHas('latestRevision', fn ($r) => $r->where('title', 'ilike', '%'.$search.'%')))
                ->orderByDesc('id')->paginate(20)->withQueryString()]);
    }

    public function create(string $kind, CatalogQueries $queries): Response
    {
        $type = CatalogKind::from($kind);
        Gate::authorize('create', [CatalogListing::class, $type]);

        return Inertia::render('catalog/create', ['kind' => $kind, ...$queries->formOptions($type)]);
    }

    public function store(StoreListingRequest $request, string $kind, CatalogWriter $writer): RedirectResponse
    {
        $listing = $writer->save($request->user(), CatalogKind::from($kind), $request->validated());

        return to_route('catalog.show', $listing)->with('success', 'Draft created. Submit it for LGU review when ready.');
    }

    public function show(int $listing, OrganizationContext $context, CatalogQueries $queries): Response
    {
        $record = CatalogListing::query()->forContext($context)->findOrFail($listing);
        Gate::authorize('view', $record);

        return Inertia::render('catalog/show', [...$queries->detail($record), ...$queries->formOptions($record->kind)]);
    }

    public function update(UpdateListingRequest $request, CatalogListing $listing, CatalogWriter $writer): RedirectResponse
    {
        $writer->save($request->user(), $listing->kind, $request->validated(), $listing);

        return to_route('catalog.show', $listing)->with('success', 'Draft saved. Published content remains on its approved version.');
    }
}
