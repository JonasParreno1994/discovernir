<?php

namespace App\Http\Middleware;

use Illuminate\Contracts\Cache\Factory as CacheFactory;
use Illuminate\Contracts\Session\Session;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Session\SessionManager;

class StartPageSession extends StartSession
{
    public function __construct(SessionManager $manager, CacheFactory $cacheFactory)
    {
        parent::__construct($manager, static fn () => $cacheFactory);
    }

    /** @param Session $session */
    protected function storeCurrentUrl(Request $request, $session): void
    {
        // JSON ceremonies are not pages to return to after form validation fails.
        if ($request->expectsJson() || $request->routeIs('passkey.*', 'super-admin.passkey.*', 'catalog.media.*', 'government.lgu-applications.document', 'enterprise.document', 'enterprise-reviews.document', 'display.logo', 'display.banner', 'display.slide') || $request->headers->has('X-Inertia-Prefetch')) {
            return;
        }

        if ($request->isMethod('GET') && $request->headers->has('X-Inertia') && $request->route() instanceof Route
            && ! $request->prefetch() && ! $request->isPrecognitive()) {
            $session->put('_previous.url', $request->fullUrl());
            $session->put('_previous.route', $request->route()->getName());

            return;
        }

        parent::storeCurrentUrl($request, $session);
    }
}
