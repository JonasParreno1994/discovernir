<?php

use App\Http\Controllers\MobileTouristAccountController;
use App\Http\Controllers\MobileTouristAuthController;
use App\Http\Controllers\PublicCatalogController;
use App\Http\Controllers\PublicTourismController;
use App\Http\Controllers\TouristReservationController;
use App\Http\Middleware\AuthenticateMobileTourist;
use App\Http\Middleware\CatalogResponseHeaders;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
use Illuminate\Support\Facades\Route;

require __DIR__.'/mobile-enterprise.php';

// Anonymous landing page and approved catalog.
Route::prefix('public')->name('public.')->middleware(['throttle:60,1', CatalogResponseHeaders::class])->group(function () {
    Route::get('landing', [PublicTourismController::class, 'landing'])->name('landing');
    Route::get('places', [PublicCatalogController::class, 'places'])->name('places.index');
    Route::get('attractions/map', [PublicCatalogController::class, 'map'])->name('attractions.map');
    Route::get('attractions', [PublicCatalogController::class, 'index'])->defaults('kind', 'attraction')->name('attractions.index');
    Route::get('attractions/{slug}', [PublicCatalogController::class, 'show'])->defaults('kind', 'attraction')->name('attractions.show');
    Route::get('enterprises', [PublicCatalogController::class, 'index'])->defaults('kind', 'enterprise')->name('enterprises.index');
    Route::get('enterprises/{slug}', [PublicCatalogController::class, 'show'])->defaults('kind', 'enterprise')->name('enterprises.show');
    Route::get('media/{media}', [PublicCatalogController::class, 'media'])->name('media.show');
});

Route::prefix('mobile/tourist')->name('mobile.tourist.')->middleware(CatalogResponseHeaders::class)->group(function () {
    Route::get('registration', [MobileTouristAuthController::class, 'registration'])->middleware('throttle:60,1,mobile-tourist-registration')->name('registration');
    Route::post('register', [MobileTouristAuthController::class, 'register'])->middleware('throttle:registration')->name('register');
    Route::post('login', [MobileTouristAuthController::class, 'login'])->middleware('throttle:login')->name('login');
    Route::post('forgot-password', [MobileTouristAuthController::class, 'forgotPassword'])->middleware('throttle:password-recovery')->name('forgot-password');
    Route::post('reset-password', [MobileTouristAuthController::class, 'resetPassword'])->middleware('throttle:password-recovery')->name('reset-password');
    Route::get('businesses/{slug}/offers', [TouristReservationController::class, 'offersMobile'])->middleware('throttle:60,1,mobile-tourist-offers')->name('businesses.offers');

    Route::middleware([AuthenticateMobileTourist::class, 'throttle:60,1,mobile-tourist'])->group(function () {
        Route::get('account', [MobileTouristAccountController::class, 'show'])->name('account');
        Route::delete('logout', [MobileTouristAuthController::class, 'logout'])->name('logout');
        Route::post('verification-notification', [MobileTouristAuthController::class, 'resendVerification'])->middleware('throttle:6,1,mobile-tourist-verification')->name('verification-notification');
        Route::patch('origin', [MobileTouristAccountController::class, 'updateOrigin'])->name('origin');
        Route::patch('preferences', [MobileTouristAccountController::class, 'preferences'])->name('preferences');
        Route::post('trips', [MobileTouristAccountController::class, 'startTrip'])->middleware('throttle:20,1,mobile-tourist-trips')->name('trips');
        Route::get('qr', [MobileTouristAccountController::class, 'downloadQr'])->middleware(EnsureEmailIsVerified::class)->name('qr');
        Route::get('reservations', [TouristReservationController::class, 'indexMobile'])->name('reservations');
        Route::patch('reservations/{reservation}/cancel', [TouristReservationController::class, 'cancelMobile'])->whereUlid('reservation')
            ->middleware('throttle:20,1,mobile-tourist-cancel')->name('reservations.cancel');
        Route::post('businesses/{slug}/reservations', [TouristReservationController::class, 'storeMobile'])
            ->middleware([EnsureEmailIsVerified::class, 'throttle:15,1,mobile-tourist-reserve'])->name('businesses.reserve');
    });
});
