<?php

namespace App\Providers;

use App\Listeners\RecordAuthenticationEvent;
use App\Models\ArrivalObservation;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Models\CatalogRevision;
use App\Models\DataSource;
use App\Models\IngestionBatch;
use App\Models\LguApplication;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\ReportingGrant;
use App\Policies\ArrivalObservationPolicy;
use App\Policies\CatalogCategoryPolicy;
use App\Policies\CatalogListingPolicy;
use App\Policies\CatalogMediaPolicy;
use App\Policies\CatalogRevisionPolicy;
use App\Policies\DataSourcePolicy;
use App\Policies\IngestionBatchPolicy;
use App\Policies\LguApplicationPolicy;
use App\Policies\OrganizationMembershipPolicy;
use App\Policies\OrganizationPolicy;
use App\Policies\ReportingGrantPolicy;
use App\Services\GovernmentScope;
use App\Services\OrganizationContext;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Laravel\Fortify\Events\RecoveryCodeReplaced;
use Laravel\Fortify\Events\RecoveryCodesGenerated;
use Laravel\Fortify\Events\TwoFactorAuthenticationConfirmed;
use Laravel\Fortify\Events\TwoFactorAuthenticationDisabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationEnabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;
use Laravel\Passkeys\Events\PasskeyDeleted;
use Laravel\Passkeys\Events\PasskeyRegistered;

class AuthServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(OrganizationContext::class);
    }

    public function boot(): void
    {
        Event::listen([
            PasskeyRegistered::class, PasskeyDeleted::class,
            RecoveryCodesGenerated::class, RecoveryCodeReplaced::class,
            Login::class, Logout::class, Failed::class,
            PasswordReset::class, Registered::class, Verified::class,
            TwoFactorAuthenticationEnabled::class, TwoFactorAuthenticationConfirmed::class,
            TwoFactorAuthenticationDisabled::class, TwoFactorAuthenticationFailed::class,
        ], [RecordAuthenticationEvent::class, 'record']);
        Gate::policy(Organization::class, OrganizationPolicy::class);
        Gate::policy(LguApplication::class, LguApplicationPolicy::class);
        Gate::policy(ArrivalObservation::class, ArrivalObservationPolicy::class);
        Gate::policy(DataSource::class, DataSourcePolicy::class);
        Gate::policy(IngestionBatch::class, IngestionBatchPolicy::class);
        Gate::policy(ReportingGrant::class, ReportingGrantPolicy::class);
        Gate::policy(CatalogListing::class, CatalogListingPolicy::class);
        Gate::policy(CatalogCategory::class, CatalogCategoryPolicy::class);
        Gate::policy(CatalogMedia::class, CatalogMediaPolicy::class);
        Gate::policy(CatalogRevision::class, CatalogRevisionPolicy::class);
        Gate::policy(OrganizationMembership::class, OrganizationMembershipPolicy::class);
        Gate::define('manage-platform', fn () => app(OrganizationContext::class)->isPlatformAdmin());
        Gate::define('manage-accounts', fn () => app(OrganizationContext::class)->isNirTourismAdmin() || app(OrganizationContext::class)->isPlatformAdmin());
        Gate::define('view-lgu-tourist-arrivals', fn () => app(OrganizationContext::class)->isNirTourismAdmin() || app(OrganizationContext::class)->isPlatformAdmin());
        Gate::define('view-enterprise-arrivals', function () {
            $context = app(OrganizationContext::class);

            return $context->canViewEnterpriseArrivals($context->membership());
        });
        Gate::define('access-capacity-planning', function () {
            $context = app(OrganizationContext::class);

            return $context->canViewEnterpriseArrivals($context->membership());
        });
        Gate::define('manage-display-settings', fn () => app(OrganizationContext::class)->isNirTourismAdmin() || app(OrganizationContext::class)->isPlatformAdmin());
        Gate::define('manage-lgu-memberships', fn () => app(GovernmentScope::class)->canApproveLguMemberships());
        Gate::define('provision-provincial-offices', fn () => app(GovernmentScope::class)->canProvisionProvincialOffices());
    }
}
