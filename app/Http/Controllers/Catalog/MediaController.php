<?php

namespace App\Http\Controllers\Catalog;

use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\DeleteMediaRequest;
use App\Http\Requests\Catalog\StoreMediaRequest;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Services\CatalogPhotos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MediaController extends Controller
{
    public function store(StoreMediaRequest $request, CatalogListing $listing, CatalogPhotos $photos): RedirectResponse
    {
        $photos->store($request->user(), $listing, $request->validated());

        return to_route('catalog.show', $listing)->with('success', 'Photo processed and added to this draft.');
    }

    public function destroy(DeleteMediaRequest $request, CatalogListing $listing, CatalogMedia $media, CatalogPhotos $photos): RedirectResponse
    {
        $photos->remove($request->user(), $listing, $media, $request->validated());

        return to_route('catalog.show', $listing)->with('success', 'Photo removed from this draft.');
    }

    public function show(CatalogMedia $media): StreamedResponse
    {
        abort_if($media->listing === null, 404);
        Gate::authorize('view', $media);
        abort_unless(Storage::disk('catalog')->exists($media->path), 404);

        return Storage::disk('catalog')->response($media->path, 'photo.jpg', ['Content-Type' => 'image/jpeg', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }
}
