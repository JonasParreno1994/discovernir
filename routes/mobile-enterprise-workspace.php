<?php

use App\Http\Controllers\Catalog\ListingController;
use App\Http\Controllers\Catalog\MediaController;
use App\Http\Controllers\Catalog\WorkflowController;
use App\Http\Controllers\EnterpriseGuestVisitController;
use App\Http\Controllers\EnterpriseOfferController;
use App\Http\Controllers\EnterprisePageController;
use App\Http\Controllers\MobileEnterpriseWorkspaceController;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
use Illuminate\Support\Facades\Route;

Route::middleware(EnsureEmailIsVerified::class)->group(function () {
    Route::get('workspace', MobileEnterpriseWorkspaceController::class)->name('workspace');

    Route::get('arrival-summary', [EnterpriseGuestVisitController::class, 'arrivalSummaryMobile'])->name('arrival-summary.index');
    Route::get('arrival-summary/export', [EnterpriseGuestVisitController::class, 'exportArrivalSummary'])->name('arrival-summary.export');

    require __DIR__.'/mobile-enterprise-members.php';

    Route::prefix('offers')->name('offers.')->group(function () {
        Route::get('/', [EnterpriseOfferController::class, 'indexMobile'])->name('index');
        Route::post('/', [EnterpriseOfferController::class, 'storeMobile'])->middleware('throttle:20,1,mobile-enterprise-offer-write')->name('store');
        Route::patch('services', [EnterpriseOfferController::class, 'saveServicesMobile'])->middleware('throttle:20,1,mobile-enterprise-service-write')->name('save-services');
        Route::patch('{offer}', [EnterpriseOfferController::class, 'updateMobile'])->whereNumber('offer')->middleware('throttle:20,1,mobile-enterprise-offer-write')->name('update');
        Route::delete('{offer}', [EnterpriseOfferController::class, 'destroyMobile'])->whereNumber('offer')->middleware('throttle:20,1,mobile-enterprise-offer-write')->name('destroy');
        Route::get('photos/{photo}', [EnterpriseOfferController::class, 'photo'])->whereNumber('photo')->name('photo');
        Route::patch('reservations/{reservation}', [EnterpriseOfferController::class, 'decideMobile'])->whereUlid('reservation')
            ->middleware('throttle:30,1,mobile-enterprise-reservation-write')->name('decide');
    });

    Route::prefix('guest-visits')->name('guest-visits.')->group(function () {
        Route::get('/', [EnterpriseGuestVisitController::class, 'indexMobile'])->name('index');
        Route::post('/', [EnterpriseGuestVisitController::class, 'storeMobile'])->middleware('throttle:60,1,mobile-enterprise-guest-write')->name('store');
        Route::patch('{visit}/checkout', [EnterpriseGuestVisitController::class, 'checkoutMobile'])->whereNumber('visit')
            ->middleware('throttle:60,1,mobile-enterprise-guest-write')->name('checkout');
    });

    Route::prefix('page-settings')->name('page.')->group(function () {
        Route::get('/', [EnterprisePageController::class, 'editMobile'])->name('edit');
        Route::patch('/', [EnterprisePageController::class, 'updateMobile'])->middleware('throttle:20,1,mobile-enterprise-page-write')->name('update');
        Route::post('photos', [EnterprisePageController::class, 'uploadMobile'])->middleware('throttle:10,1,mobile-enterprise-gallery-upload')->name('upload');
        Route::get('photos/{photo}', [EnterprisePageController::class, 'photo'])->whereUuid('photo')->name('photo');
        Route::patch('photos/{photo}/cover', [EnterprisePageController::class, 'coverMobile'])->whereUuid('photo')
            ->middleware('throttle:20,1,mobile-enterprise-gallery-write')->name('cover');
        Route::delete('photos/{photo}', [EnterprisePageController::class, 'removePhotoMobile'])->whereUuid('photo')
            ->middleware('throttle:20,1,mobile-enterprise-gallery-write')->name('remove-photo');
    });

    Route::prefix('catalog')->name('catalog.')->group(function () {
        Route::get('/', [ListingController::class, 'indexMobile'])->name('index');
        Route::get('options', [ListingController::class, 'optionsMobile'])->name('options');
        Route::post('/', [ListingController::class, 'storeMobile'])->defaults('kind', 'enterprise')
            ->middleware('throttle:20,1,mobile-enterprise-catalog-write')->name('store');
        Route::get('media/{media}', [MediaController::class, 'showMobile'])->whereNumber('media')->name('media.show');
        Route::get('{listing}', [ListingController::class, 'showMobile'])->whereNumber('listing')->name('show');
        Route::patch('{listing}', [ListingController::class, 'updateMobile'])->whereNumber('listing')
            ->middleware('throttle:20,1,mobile-enterprise-catalog-write')->name('update');
        Route::delete('{listing}', [WorkflowController::class, 'destroyMobile'])->whereNumber('listing')
            ->middleware('throttle:20,1,mobile-enterprise-catalog-write')->name('destroy');
        Route::post('{listing}/submit', [WorkflowController::class, 'submitMobile'])->whereNumber('listing')
            ->middleware('throttle:20,1,mobile-enterprise-catalog-write')->name('submit');
        Route::post('{listing}/withdraw', [WorkflowController::class, 'withdrawMobile'])->whereNumber('listing')
            ->middleware('throttle:20,1,mobile-enterprise-catalog-write')->name('withdraw');
        Route::post('{listing}/media', [MediaController::class, 'storeMobile'])->whereNumber('listing')
            ->middleware('throttle:10,1,mobile-enterprise-catalog-media')->name('media.store');
        Route::delete('{listing}/media/{media}', [MediaController::class, 'destroyMobile'])->whereNumber('listing')->whereNumber('media')
            ->scopeBindings()->middleware('throttle:10,1,mobile-enterprise-catalog-media')->name('media.destroy');
    });
});
