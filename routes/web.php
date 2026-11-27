<?php

use App\Http\Controllers\Admin\AccountController;
use App\Http\Controllers\Admin\AuditController;
use App\Http\Controllers\Admin\GeographyController;
use App\Http\Controllers\Admin\MembershipController;
use App\Http\Controllers\Admin\OrganizationController;
use App\Http\Controllers\Government\LguMembershipController;
use App\Http\Controllers\Government\ProvincialOfficeController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\LguApplicationController;
use App\Http\Controllers\Workspace\OrganizationContextController;
use App\Http\Controllers\Workspace\OrganizationProfileController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Passkeys\Http\Controllers\PasskeyLoginController;

Route::inertia('/', 'welcome')->name('home');
Route::middleware('guest')->group(function () {
    Route::get('register', [LguApplicationController::class, 'create'])->name('register');
    Route::post('register', [LguApplicationController::class, 'store'])->middleware('throttle:registration')->name('register.store');

    Route::prefix('portal-nirtourism001')->name('super-admin.')->group(function () {
        Route::inertia('/', 'auth/login')->name('login');
        Route::post('/', [AuthenticatedSessionController::class, 'store'])->middleware('throttle:login')->name('login.store');

        if (Features::enabled(Features::passkeys())) {
            Route::get('passkey/options', [PasskeyLoginController::class, 'index'])->middleware('throttle:passkeys')->name('passkey.options');
            Route::post('passkey', [PasskeyLoginController::class, 'store'])->middleware('throttle:passkeys')->name('passkey.login');
        }
    });
});
Route::middleware('auth')->group(function () {
    Route::get('lgu-applications', [LguApplicationController::class, 'index'])->name('lgu-applications.index');
});
Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::get('government/lgu-memberships', [LguMembershipController::class, 'index'])
        ->middleware('can:manage-lgu-memberships')->name('government.lgu-memberships.index');
    Route::prefix('government/provincial-offices')->name('government.provincial-offices.')->middleware('can:provision-provincial-offices')->group(function () {
        Route::get('/', [ProvincialOfficeController::class, 'index'])->name('index');
        Route::post('/', [ProvincialOfficeController::class, 'store'])->middleware('throttle:10,1')->name('store');
    });
    Route::prefix('government/lgu-applications')->name('government.lgu-applications.')->middleware('can:manage-lgu-memberships')->group(function () {
        Route::get('/', [App\Http\Controllers\Government\LguApplicationController::class, 'index'])->name('index');
        Route::get('{application}', [App\Http\Controllers\Government\LguApplicationController::class, 'show'])->name('show');
        Route::get('{application}/verification-id', [App\Http\Controllers\Government\LguApplicationController::class, 'document'])->name('document');
        Route::post('{application}/review', [App\Http\Controllers\Government\LguApplicationController::class, 'review'])->middleware('throttle:20,1')->name('review');
    });
    Route::get('workspace', [OrganizationContextController::class, 'index'])->name('workspace.index');
    Route::post('workspace/context', [OrganizationContextController::class, 'store'])->middleware('throttle:20,1')->name('workspace.context.store');
    Route::get('workspace/organizations/{organization}', [OrganizationProfileController::class, 'show'])->name('workspace.organizations.show');
    Route::patch('workspace/organizations/{organization}', [OrganizationProfileController::class, 'update'])->name('workspace.organizations.update');
    Route::prefix('admin')->name('admin.')->middleware('can:manage-platform')->group(function () {
        Route::get('accounts', [AccountController::class, 'index'])->name('accounts.index');
        Route::patch('accounts/{user}', [AccountController::class, 'update'])->name('accounts.update');
        Route::get('audit', [AuditController::class, 'index'])->name('audit.index');
        Route::get('geography', [GeographyController::class, 'index'])->name('geography.index');
        Route::get('organizations', [OrganizationController::class, 'index'])->name('organizations.index');
        Route::post('organizations', [OrganizationController::class, 'store'])->name('organizations.store');
        Route::get('organizations/{organization}', [OrganizationController::class, 'show'])->name('organizations.show');
        Route::patch('organizations/{organization}', [OrganizationController::class, 'update'])->name('organizations.update');
    });
    Route::get('organizations/{organization}/members', [InvitationController::class, 'members'])->name('members.index');
    Route::post('organizations/{organization}/invitations', [InvitationController::class, 'store'])->middleware('throttle:10,1')->name('invitations.store');
    Route::delete('organizations/{organization}/invitations/{invitation}', [InvitationController::class, 'revoke'])->name('invitations.revoke');
    Route::get('invitations/{token}', [InvitationController::class, 'show'])->name('invitations.show');
    Route::post('invitations/{token}', [InvitationController::class, 'accept'])->middleware('throttle:10,1')->name('invitations.accept');
    Route::post('organizations/{organization}/memberships', [MembershipController::class, 'store'])->name('memberships.store');
    Route::patch('organizations/{organization}/memberships/{membership}', [MembershipController::class, 'update'])->scopeBindings()->name('memberships.update');
});
require __DIR__.'/settings.php';
require __DIR__.'/catalog.php';
require __DIR__.'/arrivals.php';
