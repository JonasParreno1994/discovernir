<?php

use App\Http\Controllers\Admin\CatalogCategoryController;
use App\Http\Controllers\Catalog\CapacityPlanningController;
use App\Http\Controllers\Catalog\ListingController;
use App\Http\Controllers\Catalog\MediaController;
use App\Http\Controllers\Catalog\ModerationController;
use App\Http\Controllers\Catalog\WorkflowController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::prefix('catalog')->name('catalog.')->group(function () {
        Route::get('attraction/capacity', [CapacityPlanningController::class, 'index'])->can('access-capacity-planning')->name('capacity.index');
        Route::put('attraction/capacity/{month}', [CapacityPlanningController::class, 'update'])->where('month', '[0-9]{4}-(0[1-9]|1[0-2])')->name('capacity.update');
        Route::delete('attraction/capacity/{month}', [CapacityPlanningController::class, 'destroy'])->where('month', '[0-9]{4}-(0[1-9]|1[0-2])')->name('capacity.destroy');
        Route::get('listings/{listing}', [ListingController::class, 'show'])->name('show');
        Route::patch('listings/{listing}', [ListingController::class, 'update'])->name('update');
        Route::delete('listings/{listing}', [WorkflowController::class, 'destroy'])->name('destroy');
        Route::post('listings/{listing}/submit', [WorkflowController::class, 'submit'])->middleware('throttle:20,1')->name('submit');
        Route::put('listings/{listing}/feature', [WorkflowController::class, 'feature'])->name('feature');
        Route::post('listings/{listing}/review', [WorkflowController::class, 'review'])->middleware('throttle:20,1')->name('review');
        Route::post('listings/{listing}/withdraw', [WorkflowController::class, 'withdraw'])->name('withdraw');
        Route::post('listings/{listing}/media', [MediaController::class, 'store'])->middleware('throttle:10,1')->name('media.store');
        Route::delete('listings/{listing}/media/{media}', [MediaController::class, 'destroy'])->scopeBindings()->name('media.destroy');
        Route::get('media/{media}', [MediaController::class, 'show'])->name('media.show');
        Route::get('{kind}/create', [ListingController::class, 'create'])->whereIn('kind', ['attraction', 'enterprise'])->name('create');
        Route::get('{kind}', [ListingController::class, 'index'])->whereIn('kind', ['attraction', 'enterprise'])->name('index');
        Route::post('{kind}', [ListingController::class, 'store'])->whereIn('kind', ['attraction', 'enterprise'])->middleware('throttle:20,1')->name('store');
    });
    Route::get('moderation', [ModerationController::class, 'index'])->name('moderation.index');
    Route::get('moderation/{listing}', [ModerationController::class, 'show'])->name('moderation.show');
    Route::prefix('admin/catalog-categories')->name('catalog-categories.')->group(function () {
        Route::get('/', [CatalogCategoryController::class, 'index'])->name('index');
        Route::post('/', [CatalogCategoryController::class, 'store'])->name('store');
        Route::patch('{category}', [CatalogCategoryController::class, 'update'])->name('update');
        Route::delete('{category}', [CatalogCategoryController::class, 'destroy'])->name('destroy');
    });
});
