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
        abort_if($context->portal() === 'lgu' && ! $context->membership(), 403);
        if (! $request->user()?->hasVerifiedEmail() && $context->hasLguApplicationApproval()) {
            return $next($request);
        }

        return parent::handle($request, $next, $redirectToRoute);
    }
}
