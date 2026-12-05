<?php

namespace App\Http\Middleware;

use App\Models\MobileTouristSession;
use Closure;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateMobileTourist implements AuthenticatesRequests
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = MobileTouristSession::authenticate($request);
        abort_unless($user !== null, 401, 'Unauthenticated.');
        $request->setUserResolver(static fn () => $user);

        return $next($request);
    }
}
