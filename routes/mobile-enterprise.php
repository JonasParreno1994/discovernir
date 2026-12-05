<?php

use App\Http\Controllers\EnterpriseApplicationController;
use App\Http\Controllers\MobileEnterpriseApplicationController;
use App\Http\Controllers\MobileEnterpriseAuthController;
use App\Http\Middleware\AuthenticateMobileEnterprise;
use App\Http\Middleware\CatalogResponseHeaders;
use Illuminate\Support\Facades\Route;

Route::prefix('mobile/enterprise')->name('mobile.enterprise.')->middleware(CatalogResponseHeaders::class)->group(function () {
    Route::get('registration', [MobileEnterpriseAuthController::class, 'registration'])->middleware('throttle:60,1,mobile-enterprise-registration')->name('registration');
    Route::get('locations/{lgu}', [EnterpriseApplicationController::class, 'location'])->whereNumber('lgu')
        ->middleware('throttle:60,1,mobile-enterprise-location')->name('location');
    Route::post('register', [MobileEnterpriseAuthController::class, 'register'])->middleware('throttle:registration')->name('register');
    Route::post('login', [MobileEnterpriseAuthController::class, 'login'])->middleware('throttle:login')->name('login');
    Route::post('forgot-password', [MobileEnterpriseAuthController::class, 'forgotPassword'])->middleware('throttle:password-recovery')->name('forgot-password');
    Route::post('reset-password', [MobileEnterpriseAuthController::class, 'resetPassword'])->middleware('throttle:password-recovery')->name('reset-password');

    Route::middleware([AuthenticateMobileEnterprise::class, 'throttle:60,1,mobile-enterprise'])->group(function () {
        Route::delete('logout', [MobileEnterpriseAuthController::class, 'logout'])->name('logout');
        Route::post('verification-notification', [MobileEnterpriseAuthController::class, 'resendVerification'])
            ->middleware('throttle:6,1,mobile-enterprise-verification')->name('verification-notification');

        Route::prefix('applications')->name('applications.')->group(function () {
            Route::get('/', [MobileEnterpriseApplicationController::class, 'index'])->name('index');
            Route::get('create', [MobileEnterpriseApplicationController::class, 'create'])->name('create');
            Route::post('/', [MobileEnterpriseApplicationController::class, 'store'])->middleware('throttle:10,1,mobile-enterprise-apply')->name('store');
            Route::get('{application}', [MobileEnterpriseApplicationController::class, 'show'])->whereUlid('application')->name('show');
            Route::get('{application}/edit', [MobileEnterpriseApplicationController::class, 'edit'])->whereUlid('application')->name('edit');
            Route::post('{application}/resubmit', [MobileEnterpriseApplicationController::class, 'update'])->whereUlid('application')
                ->middleware('throttle:10,1,mobile-enterprise-apply')->name('update');
            Route::get('{application}/documents/{document}', [EnterpriseApplicationController::class, 'document'])->whereUlid('application')
                ->whereIn('document', ['permit', 'authorization'])->name('document');
        });

        require __DIR__.'/mobile-enterprise-workspace.php';
    });
});
