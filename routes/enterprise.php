<?php

use App\Http\Controllers\EnterpriseAccountController;
use App\Http\Controllers\EnterpriseApplicationController;
use App\Http\Controllers\EnterpriseGuestVisitController;
use App\Http\Controllers\EnterpriseOfferController;
use App\Http\Controllers\EnterprisePageController;
use App\Http\Controllers\MobileEnterpriseAuthController;
use App\Http\Middleware\CatalogResponseHeaders;
use App\Http\Middleware\RecordSiteVisit;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;

Route::prefix('tourism-enterprise')->name('enterprise.')->middleware(CatalogResponseHeaders::class)->group(function () {
    Route::match(['get', 'post'], 'verify-mobile/{user}/{hash}', [MobileEnterpriseAuthController::class, 'verifyEmail'])
        ->whereNumber('user')->middleware(['signed', 'throttle:6,1'])->withoutMiddleware(RecordSiteVisit::class)
        ->name('mobile-verify');

    Route::get('/', fn () => auth()->check() ? to_route('enterprise.index') : to_route('enterprise.account'))->name('home');
    Route::get('locations/{lgu}', [EnterpriseApplicationController::class, 'location'])->whereNumber('lgu')->name('location');
    Route::middleware(['auth', 'verified'])->prefix('arrival-summary')->name('arrival-summary.')->group(function () {
        Route::get('/', [EnterpriseGuestVisitController::class, 'arrivalSummary'])->name('index');
        Route::get('export', [EnterpriseGuestVisitController::class, 'exportArrivalSummary'])->name('export');
    });
    Route::middleware(['auth', 'verified'])->prefix('page-settings')->name('page.')->group(function () {
        Route::get('/', [EnterprisePageController::class, 'edit'])->name('edit');
        Route::patch('/', [EnterprisePageController::class, 'update'])->middleware('throttle:20,1')->name('update');
        Route::post('photos', [EnterprisePageController::class, 'upload'])->middleware('throttle:10,1')->name('upload');
        Route::get('photos/{photo}', [EnterprisePageController::class, 'photo'])->whereUuid('photo')->name('photo');
        Route::patch('photos/{photo}/cover', [EnterprisePageController::class, 'cover'])->whereUuid('photo')->middleware('throttle:20,1')->name('cover');
        Route::delete('photos/{photo}', [EnterprisePageController::class, 'removePhoto'])->whereUuid('photo')->middleware('throttle:20,1')->name('remove-photo');
    });
    Route::middleware(['auth', 'verified'])->prefix('offers')->name('offers.')->group(function () {
        Route::get('/', [EnterpriseOfferController::class, 'index'])->name('index');
        Route::post('/', [EnterpriseOfferController::class, 'store'])->middleware('throttle:20,1')->name('store');
        Route::patch('services', [EnterpriseOfferController::class, 'saveServices'])->middleware('throttle:20,1')->name('save-services');
        Route::patch('{offer}', [EnterpriseOfferController::class, 'update'])->whereNumber('offer')->middleware('throttle:20,1')->name('update');
        Route::delete('{offer}', [EnterpriseOfferController::class, 'destroy'])->whereNumber('offer')->middleware('throttle:20,1')->name('destroy');
        Route::get('photos/{photo}', [EnterpriseOfferController::class, 'photo'])->whereNumber('photo')->name('photo');
        Route::patch('reservations/{reservation}', [EnterpriseOfferController::class, 'decide'])->middleware('throttle:30,1')->name('decide');
    });
    Route::middleware(['auth', 'verified'])->prefix('guest-visits')->name('guest-visits.')->group(function () {
        Route::get('/', [EnterpriseGuestVisitController::class, 'index'])->name('index');
        Route::post('/', [EnterpriseGuestVisitController::class, 'store'])->middleware('throttle:60,1')->name('store');
        Route::patch('{visit}/checkout', [EnterpriseGuestVisitController::class, 'checkout'])->whereNumber('visit')->middleware('throttle:60,1')->name('checkout');
    });
    Route::middleware('guest')->group(function () {
        Route::get('account', [EnterpriseAccountController::class, 'create'])->name('account');
        Route::post('account', [EnterpriseAccountController::class, 'store'])->middleware('throttle:registration')->name('register');
        Route::inertia('login', 'enterprise/login')->name('sign-in');
        Route::post('login', [AuthenticatedSessionController::class, 'store'])->middleware('throttle:login')->name('login');
    });
    Route::middleware('auth')->prefix('applications')->group(function () {
        Route::get('/', [EnterpriseApplicationController::class, 'index'])->name('index');
        Route::get('create', [EnterpriseApplicationController::class, 'create'])->name('create');
        Route::post('/', [EnterpriseApplicationController::class, 'store'])->middleware('throttle:10,1')->name('store');
        Route::get('{application}', [EnterpriseApplicationController::class, 'show'])->name('show');
        Route::get('{application}/edit', [EnterpriseApplicationController::class, 'edit'])->name('edit');
        Route::post('{application}/resubmit', [EnterpriseApplicationController::class, 'update'])->middleware('throttle:10,1')->name('update');
        Route::get('{application}/documents/{document}', [EnterpriseApplicationController::class, 'document'])->whereIn('document', ['permit', 'authorization'])->name('document');
        Route::post('{application}/workspace', [EnterpriseApplicationController::class, 'workspace'])->middleware([EnsureEmailIsVerified::class, 'throttle:20,1'])->name('workspace');
    });
});

Route::prefix('government/enterprise-applications')->name('enterprise-reviews.')->middleware(['auth', 'verified', CatalogResponseHeaders::class])->group(function () {
    Route::get('/', [EnterpriseApplicationController::class, 'queue'])->name('queue');
    Route::get('{application}', [EnterpriseApplicationController::class, 'review'])->name('show');
    Route::get('{application}/documents/{document}', [EnterpriseApplicationController::class, 'document'])->whereIn('document', ['permit', 'authorization'])->name('document');
    Route::post('{application}/decision', [EnterpriseApplicationController::class, 'decide'])->middleware('throttle:20,1')->name('decide');
});
