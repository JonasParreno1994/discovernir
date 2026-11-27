<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Symfony\Component\HttpFoundation\Response;

class ThrottlePublicAuthentication
{
    public function handle(Request $request, Closure $next): Response
    {
        $limiter = match (true) {
            $request->routeIs('password.email', 'password.update') => 'password-recovery', default => null
        };

        return $limiter ? app(ThrottleRequests::class)->handle($request, $next, $limiter) : $next($request);
    }
}
