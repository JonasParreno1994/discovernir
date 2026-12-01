<?php

namespace App\Http\Controllers;

use App\Enums\CatalogKind;
use App\Http\Requests\Catalog\PublicCatalogRequest;
use App\Http\Resources\PublicListingResource;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Services\CatalogQueries;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicCatalogController extends Controller
{
    public function index(PublicCatalogRequest $request, string $kind, CatalogQueries $queries): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $catalogKind = CatalogKind::from($kind);
        $query = $queries->publicQuery($catalogKind, $filters);
        if ($catalogKind === CatalogKind::Attraction && ! empty($filters['featured'])) {
            $query->whereHas('lgu', fn ($lgu) => $lgu->whereColumn('lgus.featured_attraction_id', 'catalog_listings.id'));
        }

        return PublicListingResource::collection($query->paginate((int) ($filters['per_page'] ?? 20))->withQueryString())
            ->additional(['catalog_version' => 1]);
    }

    public function places(PublicCatalogRequest $request, CatalogQueries $queries): AnonymousResourceCollection
    {
        $filters = $request->validated();

        return PublicListingResource::collection($queries->publicQuery(null, $filters, mappedOnly: true)
            ->paginate((int) ($filters['per_page'] ?? 20))->withQueryString())
            ->additional(['catalog_version' => 1]);
    }

    public function show(string $slug, string $kind, CatalogQueries $queries): PublicListingResource
    {
        return new PublicListingResource($queries->publicListing(CatalogKind::from($kind), $slug));
    }

    public function map(PublicCatalogRequest $request, CatalogQueries $queries): JsonResponse
    {
        $filters = $request->validated();
        abort_unless(! empty($filters['bbox']), 422, 'A bounded bbox is required.');
        $rows = $queries->publicQuery(CatalogKind::Attraction, $filters)->limit(501)->get();

        return response()->json(['type' => 'FeatureCollection', 'truncated' => $rows->count() > 500, 'features' => $rows->take(500)->map(fn ($row) => ['type' => 'Feature', 'geometry' => ['type' => 'Point', 'coordinates' => [(float) $row->publishedRevision->longitude, (float) $row->publishedRevision->latitude]],
            'properties' => ['slug' => $row->slug, 'title' => $row->publishedRevision->title, 'lgu_id' => $row->lgu_id]])]);
    }

    public function media(CatalogMedia $media): StreamedResponse
    {
        $listing = CatalogListing::query()->publicApproved()->whereKey($media->listing_id)->firstOrFail();
        abort_unless(in_array($media->id, $listing->publishedRevision?->data['media_ids'] ?? [], true), 404);
        abort_unless(Storage::disk('catalog')->exists($media->path), 404);

        return Storage::disk('catalog')->response($media->path, 'photo.jpg', ['Content-Type' => 'image/jpeg', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'no-store']);
    }
}
