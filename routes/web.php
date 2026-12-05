<?php

use App\Http\Controllers\Admin\AccountController;
use App\Http\Controllers\Admin\ActivityLogController;
use App\Http\Controllers\Admin\AuditController;
use App\Http\Controllers\Admin\DisplaySettingsController;
use App\Http\Controllers\Admin\GeographyController;
use App\Http\Controllers\Admin\HeroGalleryController;
use App\Http\Controllers\Admin\MembershipController;
use App\Http\Controllers\Admin\OrganizationController;
use App\Http\Controllers\Admin\TouristArrivalController;
use App\Http\Controllers\Admin\WeatherArchiveController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EnterprisePageController;
use App\Http\Controllers\Government\LguMembershipController;
use App\Http\Controllers\Government\ProvincialOfficeController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\LandingPageLogoController;
use App\Http\Controllers\LguApplicationController;
use App\Http\Controllers\LguGalleryController;
use App\Http\Controllers\LguTourismEntryController;
use App\Http\Controllers\PublicTourismController;
use App\Http\Controllers\TouristReservationController;
use App\Http\Controllers\Workspace\OrganizationContextController;
use App\Http\Controllers\Workspace\OrganizationProfileController;
use App\Http\Middleware\CatalogResponseHeaders;
use App\Models\LguTourismEntry;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Passkeys\Http\Controllers\PasskeyLoginController;

Route::get('/', [PublicTourismController::class, 'index'])->name('home');
Route::get('interactive-map', [PublicTourismController::class, 'map'])->name('tourism.map');
Route::get('explore-by-address', [PublicTourismController::class, 'explore'])->middleware(CatalogResponseHeaders::class)->name('tourism.explore');
Route::get('explore-by-address/accommodations/{organization}/cover/{photo}', [PublicTourismController::class, 'accommodationCover'])
    ->whereNumber('organization')->whereUuid('photo')->middleware(CatalogResponseHeaders::class)->name('tourism.accommodation-cover');
Route::get('lgu-gallery/photos/{photo}', [LguGalleryController::class, 'show'])->whereNumber('photo')->middleware(CatalogResponseHeaders::class)->name('lgu-gallery.photo');
Route::get('destinations/{slug}', [PublicTourismController::class, 'show'])->defaults('kind', 'attraction')->middleware(CatalogResponseHeaders::class)->name('tourism.destination');
Route::get('tourism-businesses/{slug}', [PublicTourismController::class, 'show'])->defaults('kind', 'enterprise')->middleware(CatalogResponseHeaders::class)->name('tourism.business');
Route::get('enterprise-profiles/{reference}', [PublicTourismController::class, 'enterpriseProfile'])->whereUlid('reference')->middleware(CatalogResponseHeaders::class)->name('tourism.enterprise-profile');
Route::get('enterprise-profiles/{reference}/offer-photos/{photo}', [PublicTourismController::class, 'profileOfferPhoto'])->whereUlid('reference')->whereNumber('photo')->middleware(CatalogResponseHeaders::class)->name('tourism.profile-offer-photo');
Route::post('enterprise-profiles/{reference}/reservations', [TouristReservationController::class, 'storeForProfile'])->whereUlid('reference')->middleware(['auth', EnsureEmailIsVerified::class, CatalogResponseHeaders::class, 'throttle:15,1'])->name('tourism.profile-reserve');
Route::get('tourism-businesses/{slug}/photos/{photo}', [PublicTourismController::class, 'enterprisePhoto'])->whereUuid('photo')->middleware(CatalogResponseHeaders::class)->name('tourism.business-photo');
Route::get('tourism-businesses/{slug}/offer-photos/{photo}', [PublicTourismController::class, 'offerPhoto'])->whereNumber('photo')->middleware(CatalogResponseHeaders::class)->name('tourism.offer-photo');
Route::post('tourism-businesses/{slug}/reservations', [TouristReservationController::class, 'store'])->middleware(['auth', EnsureEmailIsVerified::class, CatalogResponseHeaders::class, 'throttle:15,1'])->name('tourism.reserve');
Route::get('site-logo/{version}.png', LandingPageLogoController::class)->whereUuid('version')->name('display.logo');
Route::get('site-footer-logo/{version}.png', [LandingPageLogoController::class, 'footerLogo'])->whereUuid('version')->name('display.footer-logo');
Route::get('site-header-image/{version}.png', [LandingPageLogoController::class, 'headerImage'])->whereUuid('version')->name('display.header-image');
Route::get('site-social-image/{version}.jpg', [LandingPageLogoController::class, 'socialImage'])->whereUuid('version')->name('display.social-image');
Route::get('site-banner/{version}.jpg', [LandingPageLogoController::class, 'banner'])->whereUuid('version')->name('display.banner');
Route::middleware('guest')->group(function () {
    Route::get('register', [LguApplicationController::class, 'create'])->name('register');
    Route::post('register', [LguApplicationController::class, 'store'])->middleware('throttle:registration')->name('register.store');
    Route::get('invitations/{token}/provincial-setup', [InvitationController::class, 'provincialSetup'])
        ->middleware(CatalogResponseHeaders::class)->name('invitations.provincial-setup');
    Route::post('invitations/{token}/provincial-setup', [InvitationController::class, 'activateProvincialOfficer'])
        ->middleware([CatalogResponseHeaders::class, 'throttle:10,1'])->name('invitations.provincial-activate');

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
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::prefix('lgu/gallery')->name('lgu-gallery.')->can('publish', LguTourismEntry::class)
        ->controller(LguGalleryController::class)->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/', 'store')->middleware('throttle:20,1')->name('store');
            Route::delete('{photo}', 'destroy')->whereNumber('photo')->name('destroy');
        });
    Route::prefix('lgu/tourism-programming')->name('lgu-tourism.')
        ->can('viewAny', LguTourismEntry::class)->controller(LguTourismEntryController::class)->group(function () {
            Route::get('/', 'index')->name('index');
            Route::get('create', 'create')->name('create');
            Route::post('/', 'store')->middleware('throttle:20,1')->name('store');
            Route::get('{entry}/edit', 'edit')->whereNumber('entry')->can('update', 'entry')->name('edit');
            Route::patch('{entry}', 'update')->whereNumber('entry')->can('update', 'entry')->name('update');
            Route::delete('{entry}', 'destroy')->whereNumber('entry')->can('delete', 'entry')->name('destroy');
        });
    Route::prefix('admin/display-settings')->name('display-settings.')->middleware('can:manage-display-settings')->group(function () {
        Route::get('/', [DisplaySettingsController::class, 'edit'])->name('edit');
        Route::post('/', [DisplaySettingsController::class, 'update'])->name('update');
        Route::post('hero-gallery', [HeroGalleryController::class, 'store'])->name('hero-gallery.store');
        Route::patch('hero-gallery', [HeroGalleryController::class, 'reorder'])->name('hero-gallery.reorder');
        Route::delete('hero-gallery/{photo}', [HeroGalleryController::class, 'destroy'])->whereUuid('photo')->name('hero-gallery.destroy');
        Route::prefix('enterprise-pages')->name('enterprise-pages.')->middleware(CatalogResponseHeaders::class)->group(function () {
            Route::get('/', [EnterprisePageController::class, 'index'])->name('index');
            Route::prefix('{organization}')->where(['organization' => '[0-9]+'])->group(function () {
                Route::get('/', [EnterprisePageController::class, 'edit'])->name('edit');
                Route::patch('/', [EnterprisePageController::class, 'update'])->middleware('throttle:20,1')->name('update');
                Route::post('photos', [EnterprisePageController::class, 'upload'])->middleware('throttle:10,1')->name('upload');
                Route::get('photos/{photo}', [EnterprisePageController::class, 'photo'])->whereUuid('photo')->name('photo');
                Route::patch('photos/{photo}/cover', [EnterprisePageController::class, 'cover'])->whereUuid('photo')->middleware('throttle:20,1')->name('cover');
                Route::delete('photos/{photo}', [EnterprisePageController::class, 'removePhoto'])->whereUuid('photo')->middleware('throttle:20,1')->name('remove-photo');
            });
        });
    });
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
    Route::get('admin/tourist-arrivals', [TouristArrivalController::class, 'index'])
        ->middleware(['can:view-lgu-tourist-arrivals', CatalogResponseHeaders::class])->name('admin.tourist-arrivals.index');
    Route::get('admin/tourist-arrivals/data-readiness', [TouristArrivalController::class, 'readiness'])
        ->middleware(['can:view-lgu-tourist-arrivals', CatalogResponseHeaders::class])->name('admin.tourist-arrivals.readiness');
    Route::prefix('admin/tourist-arrivals/weather')->name('admin.tourist-arrivals.weather.')
        ->middleware(['can:view-lgu-tourist-arrivals', CatalogResponseHeaders::class])
        ->controller(WeatherArchiveController::class)->group(function () {
            Route::get('template', 'template')->name('template');
            Route::post('/', 'store')->middleware('throttle:10,1')->name('store');
        });
    Route::prefix('admin')->name('admin.')->middleware('can:manage-accounts')->group(function () {
        Route::get('accounts', [AccountController::class, 'index'])->name('accounts.index');
        Route::post('accounts', [AccountController::class, 'store'])->name('accounts.store');
        Route::patch('accounts/{user}', [AccountController::class, 'update'])->name('accounts.update');
        Route::patch('accounts/{user}/details', [AccountController::class, 'updateDetails'])->name('accounts.update-details');
        Route::delete('accounts/{user}', [AccountController::class, 'destroy'])->name('accounts.destroy');
        Route::middleware(CatalogResponseHeaders::class)->group(function () {
            Route::get('users-log', [ActivityLogController::class, 'users'])->name('activity.users');
            Route::get('cache-log', [ActivityLogController::class, 'cache'])->name('activity.cache');
        });
    });
    Route::prefix('admin')->name('admin.')->middleware('can:manage-platform')->group(function () {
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
require __DIR__.'/enterprise.php';
require __DIR__.'/tourist.php';

Route::get('site-slide/{version}.jpg', [LandingPageLogoController::class, 'slide'])->whereUuid('version')->name('display.slide');
