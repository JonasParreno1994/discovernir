<?php

namespace App\Http\Middleware;

use App\Enums\AccountStatus;
use App\Enums\CatalogKind;
use App\Enums\LocationAccuracy;
use App\Enums\MembershipStatus;
use App\Enums\OperatingStatus;
use App\Enums\VerificationStatus;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\EnterpriseApplication;
use App\Models\LguTourismEntry;
use App\Models\OrganizationMembership;
use App\Services\ArrivalAccess;
use App\Services\LandingPageDisplay;
use App\Services\OrganizationContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Middleware;
use Inertia\Support\Header;
use Symfony\Component\HttpFoundation\Response;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function handle(Request $request, Closure $next): Response
    {
        $page = $request->header('X-Current-Page');

        // Prefetched pages can be displayed without a GET that updates Laravel's previous URL.
        if ($request->header(Header::INERTIA)
            && in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)
            && is_string($page)
            && preg_match('~\A/(?!/)[^\x00-\x20\x7f\\\\]*\z~', $page) === 1) {
            $request->headers->set('Referer', $page);
        }

        return parent::handle($request, $next);
    }

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Shows the message a controller flashed as `success` or `error` in a toast.
     * The sign-in, LGU registration, and email verification pages show it inline instead.
     */
    private function toastSessionMessage(Request $request): void
    {
        if (! $request->hasSession() || $request->routeIs('super-admin.login', 'register', 'verification.notice')) {
            return;
        }

        foreach (['error', 'success'] as $type) {
            $message = $request->session()->get($type);

            if (is_string($message) && $message !== '') {
                Inertia::flash('toast', ['type' => $type, 'message' => $message]);

                return;
            }
        }
    }

    /** @return array<string,mixed> */
    public function share(Request $request): array
    {
        $this->toastSessionMessage($request);

        return [...parent::share($request), 'name' => config('app.name'), 'auth' => ['user' => $request->user()],
            ...($request->routeIs('home', 'tourism.*', 'tourist.*', 'register', 'enterprise.account', 'enterprise.sign-in') ? ['display' => fn () => app(LandingPageDisplay::class)->settings()] : []),
            'siteLogoUrl' => fn () => $request->user() || $request->routeIs('super-admin.login')
                ? app(LandingPageDisplay::class)->logoUrl()
                : null,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'flash' => ['success' => fn () => $request->session()->get('success'), 'error' => fn () => $request->session()->get('error')],
            'tenancy' => function () use ($request) {
                $context = app(OrganizationContext::class);
                $active = $context->membership();
                $choices = $request->user() ? $context->memberships($request->user())->with('organization')->orderBy('id')->get()
                    ->filter(fn ($m) => in_array($m->role, $m->organization->type->roles(), true))->map(fn ($m) => ['id' => $m->id, 'organization_id' => $m->organization_id, 'name' => $m->organization->name, 'type' => $m->organization->type->value, 'role' => $m->role->value])->values() : [];

                return ['active' => $active ? ['id' => $active->id, 'organization_id' => $active->organization_id, 'name' => $active->organization->name, 'type' => $active->organization->type->value, 'role' => $active->role->value] : null,
                    'catalogKind' => $active && Gate::allows('viewAny', [CatalogListing::class, CatalogKind::Attraction]) ? 'attraction' : ($active && Gate::allows('viewAny', [CatalogListing::class, CatalogKind::Enterprise]) ? 'enterprise' : null),
                    'canManageEnterpriseDirectory' => $active && $active->organization->type->value === 'lgu' && Gate::allows('viewAny', [CatalogListing::class, CatalogKind::Enterprise]),
                    'canReviewCatalog' => $active && Gate::allows('moderate', CatalogListing::class),
                    'canManageLguTourism' => $active && Gate::allows('viewAny', LguTourismEntry::class),
                    'canManageLguGallery' => $active && Gate::allows('publish', LguTourismEntry::class),
                    'canManageCatalogCategories' => $active && Gate::allows('viewAny', [CatalogCategory::class, CatalogKind::Attraction]),
                    'canManageDisplaySettings' => $active && Gate::allows('manage-display-settings'),
                    'canManageAccounts' => $active && Gate::allows('manage-accounts'),
                    'canViewLguTouristArrivals' => $active && Gate::allows('view-lgu-tourist-arrivals'),
                    'canViewEnterpriseArrivals' => $context->canViewEnterpriseArrivals($active),
                    'canManageArrivals' => $active && app(ArrivalAccess::class)->canEnter(),
                    'canReviewArrivals' => $active && app(ArrivalAccess::class)->canReview(),
                    'canViewArrivalAggregates' => $active && app(ArrivalAccess::class)->canAggregate(),
                    'canManageLguMemberships' => $active && Gate::allows('manage-lgu-memberships'),
                    'canReviewEnterpriseApplications' => $active && Gate::allows('viewQueue', EnterpriseApplication::class),
                    'enterprisePortal' => $context->portal() === 'enterprise',
                    'canRecordGuestVisits' => $context->canRecordGuestVisits($active),
                    'canManageEnterpriseOffers' => $active && $context->hasEnterpriseApplicationApproval(),
                    'touristPortal' => $context->portal() === 'tourist',
                    'canProvisionProvincialOffices' => $active && Gate::allows('provision-provincial-offices'),
                    'choices' => $choices, 'canManagePlatform' => $context->isPlatformAdmin(), 'canManageMembers' => $active && Gate::allows('manage', [OrganizationMembership::class, $active->organization])];
            },
            'options' => ['accountStatuses' => AccountStatus::cases(), 'accountReasons' => config('nir.account_status_reasons'), 'membershipStatuses' => MembershipStatus::cases(), 'verificationStatuses' => VerificationStatus::cases(),
                'operatingStatuses' => OperatingStatus::cases(), 'locationAccuracies' => LocationAccuracy::cases()],
        ];
    }
}
