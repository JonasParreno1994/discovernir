<?php

namespace App\Http\Middleware;

use App\Services\Audit;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class RecordUserActivity
{
    public function __construct(private Audit $audit) {}

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $route = $request->route()?->getName();
        $user = $request->user();
        $pageView = $request->isMethod('GET') && $response->isSuccessful()
            && ($response->headers->has('X-Inertia') || str_starts_with($response->headers->get('Content-Type', ''), 'text/html'))
            && ! $request->routeIs('admin.activity.*', 'admin.audit.*')
            && $request->header('Purpose') !== 'prefetch'
            && ! str_starts_with($request->header('Sec-Purpose', ''), 'prefetch');
        $action = ! $request->isMethodSafe() && ($response->isSuccessful() || $response->isRedirection())
            && ! $request->session()->has('errors');

        if ($user && $route && ($pageView || $action)) {
            rescue(fn () => DB::transaction(fn () => $this->audit->record($user, 'request.'.$route, metadata: ['status' => $response->getStatusCode()])));
        }

        return $response;
    }
}
