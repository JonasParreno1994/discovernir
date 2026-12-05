<?php

namespace App\Http\Middleware;

use App\Models\MobileEnterpriseSession;
use App\Models\OrganizationMembership;
use Closure;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Http\Request;
use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateMobileEnterprise implements AuthenticatesRequests
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = MobileEnterpriseSession::authenticate($request);
        abort_unless($user !== null, 401, 'Unauthenticated.');
        $request->setUserResolver(static fn () => $user);

        $workspace = $request->header('X-Enterprise-Workspace');
        abort_if($workspace !== null && ! preg_match('/^[1-9]\d{0,17}$/D', $workspace), 400, 'Invalid enterprise workspace.');
        $membership = OrganizationMembership::query()->eligibleEnterprise($user)
            ->when($workspace !== null, fn ($query) => $query->where('organization_id', $workspace))
            ->orderBy('id')->first();
        abort_if($workspace !== null && ! $membership, 403, 'You do not belong to this workspace.');

        // Use the same organization selection as the web portal in a request-local store.
        $context = new Store('mobile-enterprise', new ArraySessionHandler(1));
        $context->put(['tourism_portal' => 'enterprise', 'active_membership_id' => $membership?->id]);
        $request->setLaravelSession($context);

        return $next($request);
    }
}
