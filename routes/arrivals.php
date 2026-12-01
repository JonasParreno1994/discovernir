<?php

use App\Http\Controllers\Arrivals\AccommodationHistoryController;
use App\Http\Controllers\Arrivals\EnterpriseArrivalController;
use App\Http\Controllers\Arrivals\GrantController;
use App\Http\Controllers\Arrivals\ImportController;
use App\Http\Controllers\Arrivals\ObservationController;
use App\Http\Controllers\Arrivals\ReportController;
use App\Http\Controllers\Arrivals\SourceController;
use App\Http\Controllers\Arrivals\WorkflowController;
use App\Http\Middleware\CatalogResponseHeaders;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', CatalogResponseHeaders::class])->group(function () {
    Route::prefix('accommodation-history')->name('accommodation-history.')->controller(AccommodationHistoryController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::get('template/{kind}', 'template')->whereIn('kind', ['occupancy', 'inventory'])->name('template');
        Route::post('/', 'store')->middleware('throttle:10,1')->name('store');
        Route::get('{batch}', 'show')->whereNumber('batch')->name('show');
        Route::post('{batch}/review', 'review')->whereNumber('batch')->middleware('throttle:20,1')->name('review');
    });
    Route::get('lgu/enterprise-arrivals', [EnterpriseArrivalController::class, 'index'])
        ->can('view-enterprise-arrivals')->name('lgu-enterprise-arrivals.index');
    Route::prefix('arrivals')->name('arrivals.')->group(function () {
        Route::get('/', [ObservationController::class, 'index'])->name('index');
        Route::get('create', [ObservationController::class, 'create'])->name('create');
        Route::get('review', [ObservationController::class, 'queue'])->name('queue');
        Route::post('review/lgu/{lgu}', [WorkflowController::class, 'reviewLgu'])->whereNumber('lgu')->middleware('throttle:10,1')->name('review-lgu');
        Route::post('/', [ObservationController::class, 'store'])->middleware('throttle:30,1')->name('store');
        Route::get('{observation}', [ObservationController::class, 'show'])->whereNumber('observation')->name('show');
        Route::post('{observation}/submit', [WorkflowController::class, 'submit'])->middleware('throttle:30,1')->name('submit');
        Route::post('{observation}/review', [WorkflowController::class, 'review'])->middleware('throttle:30,1')->name('review');
        Route::post('{observation}/correct', [WorkflowController::class, 'correct'])->middleware('throttle:30,1')->name('correct');
        Route::post('{observation}/void', [WorkflowController::class, 'void'])->middleware('throttle:30,1')->name('void');
    });
    Route::get('arrival-sources', [SourceController::class, 'index'])->name('arrival-sources.index');
    Route::post('arrival-sources', [SourceController::class, 'store'])->middleware('throttle:20,1')->name('arrival-sources.store');
    Route::prefix('arrival-imports')->name('arrival-imports.')->group(function () {
        Route::get('/', [ImportController::class, 'index'])->name('index');
        Route::get('template', [ImportController::class, 'template'])->name('template');
        Route::post('preview', [ImportController::class, 'preview'])->middleware('throttle:10,1')->name('preview');
        Route::get('{batch}', [ImportController::class, 'show'])->name('show');
        Route::post('{batch}/commit', [ImportController::class, 'commit'])->middleware('throttle:10,1')->name('commit');
        Route::post('{batch}/reverse', [ImportController::class, 'reverse'])->middleware('throttle:10,1')->name('reverse');
    });
    Route::get('arrival-reports', [ReportController::class, 'index'])->name('arrival-reports.index');
    Route::get('arrival-aggregates', [ReportController::class, 'aggregate'])->name('arrival-reports.aggregate');
    Route::get('arrival-sharing', [GrantController::class, 'index'])->name('arrival-sharing.index');
    Route::post('arrival-sharing', [GrantController::class, 'store'])->middleware('throttle:10,1')->name('arrival-sharing.store');
    Route::post('arrival-sharing/{grant}/revoke', [GrantController::class, 'revoke'])->middleware('throttle:10,1')->name('arrival-sharing.revoke');
});
