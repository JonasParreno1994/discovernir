<?php

namespace App\Http\Middleware;

use App\Services\OrganizationContext;
use Closure;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;

class EnsureOfficeAccess extends EnsureEmailIsVerified
{
    public function handle($request, Closure $next, $redirectToRoute = null)
    {
        $context = app(OrganizationContext::class);
        if ($context->portal() === 'tourist') {
            if ($request->routeIs('dashboard') && ! $request->expectsJson()) {
                return to_route('tourist.index');
            }

            abort(403);
        }
        if (in_array($context->portal(), ['lgu', 'enterprise'], true) && ! $context->membership()) {
            if ($context->portal() === 'enterprise' && $request->routeIs('dashboard') && ! $request->expectsJson()) {
                return to_route('enterprise.index');
            }
            abort(403);
        }

        return parent::handle($request, $next, $redirectToRoute);
    }
}
