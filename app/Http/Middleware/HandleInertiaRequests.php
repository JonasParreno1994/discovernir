<?php

namespace App\Http\Middleware;

use App\Enums\AccountStatus;
use App\Enums\CatalogKind;
use App\Enums\LocationAccuracy;
use App\Enums\MembershipStatus;
use App\Enums\OperatingStatus;
use App\Enums\VerificationStatus;
use App\Models\CatalogListing;
use App\Models\OrganizationMembership;
use App\Services\ArrivalAccess;
use App\Services\OrganizationContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /** @return array<string,mixed> */
    public function share(Request $request): array
    {
        return [...parent::share($request), 'name' => config('app.name'), 'auth' => ['user' => $request->user()],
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
                    'canManageArrivals' => $active && app(ArrivalAccess::class)->canEnter(),
                    'canReviewArrivals' => $active && app(ArrivalAccess::class)->canReview(),
                    'canViewArrivalAggregates' => $active && app(ArrivalAccess::class)->canAggregate(),
                    'canManageLguMemberships' => $active && Gate::allows('manage-lgu-memberships'),
                    'canProvisionProvincialOffices' => $active && Gate::allows('provision-provincial-offices'),
                    'choices' => $choices, 'canManagePlatform' => $context->isPlatformAdmin(), 'canManageMembers' => $active && Gate::allows('manage', [OrganizationMembership::class, $active->organization])];
            },
            'options' => ['accountStatuses' => AccountStatus::cases(), 'accountReasons' => config('nir.account_status_reasons'), 'membershipStatuses' => MembershipStatus::cases(), 'verificationStatuses' => VerificationStatus::cases(),
                'operatingStatuses' => OperatingStatus::cases(), 'locationAccuracies' => LocationAccuracy::cases()],
        ];
    }
}
