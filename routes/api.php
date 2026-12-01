<?php

use App\Http\Controllers\PublicCatalogController;
use App\Http\Middleware\CatalogResponseHeaders;
use Illuminate\Support\Facades\Route;

// Anonymous, read-only approved catalog. Private SPA mutations remain on web routes.
Route::prefix('public')->name('public.')->middleware(['throttle:60,1', CatalogResponseHeaders::class])->group(function () {
    Route::get('places', [PublicCatalogController::class, 'places'])->name('places.index');
    Route::get('attractions/map', [PublicCatalogController::class, 'map'])->name('attractions.map');
    Route::get('attractions', [PublicCatalogController::class, 'index'])->defaults('kind', 'attraction')->name('attractions.index');
    Route::get('attractions/{slug}', [PublicCatalogController::class, 'show'])->defaults('kind', 'attraction')->name('attractions.show');
    Route::get('enterprises', [PublicCatalogController::class, 'index'])->defaults('kind', 'enterprise')->name('enterprises.index');
    Route::get('enterprises/{slug}', [PublicCatalogController::class, 'show'])->defaults('kind', 'enterprise')->name('enterprises.show');
    Route::get('media/{media}', [PublicCatalogController::class, 'media'])->name('media.show');
});
