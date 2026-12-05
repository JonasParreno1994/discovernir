<?php

use App\Http\Controllers\MobileTouristAuthController;
use App\Http\Controllers\TouristAccountController;
use App\Http\Controllers\TouristReservationController;
use App\Http\Middleware\CatalogResponseHeaders;
use App\Http\Middleware\RecordSiteVisit;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;

Route::prefix('tourist')->name('tourist.')->middleware(CatalogResponseHeaders::class)->group(function () {
    Route::match(['get', 'post'], 'verify-mobile/{user}/{hash}', [MobileTouristAuthController::class, 'verifyEmail'])
        ->whereNumber('user')->middleware(['signed', 'throttle:6,1'])->withoutMiddleware(RecordSiteVisit::class)
        ->name('mobile-verify');

    Route::middleware('guest')->group(function () {
        Route::get('register', [TouristAccountController::class, 'create'])->name('register');
        Route::post('register', [TouristAccountController::class, 'store'])->middleware('throttle:registration')->name('register.store');
        Route::inertia('login', 'tourist/login')->name('login');
        Route::post('login', [AuthenticatedSessionController::class, 'store'])->middleware('throttle:login')->name('login.store');
    });

    Route::get('/', [TouristAccountController::class, 'show'])->middleware('auth')->name('index');
    Route::post('trips', [TouristAccountController::class, 'startTrip'])->middleware(['auth', 'throttle:20,1'])->name('trips.store');
    Route::get('reservations', [TouristReservationController::class, 'index'])->middleware('auth')->name('reservations.index');
    Route::patch('reservations/{reservation}/cancel', [TouristReservationController::class, 'cancel'])->middleware(['auth', 'throttle:20,1'])->name('reservations.cancel');
    Route::get('qr/download', [TouristAccountController::class, 'downloadQr'])->middleware(['auth', EnsureEmailIsVerified::class])->name('qr-download');
    Route::patch('origin', [TouristAccountController::class, 'updateOrigin'])->middleware('auth')->name('origin');
    Route::patch('preferences', [TouristAccountController::class, 'preferences'])->middleware('auth')->name('preferences');
});
