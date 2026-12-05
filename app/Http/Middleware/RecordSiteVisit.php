<?php

namespace App\Http\Middleware;

use App\Models\SiteVisit;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Response;

/**
 * Counts website traffic for the NIR Tourism dashboard: every page a guest or
 * signed-in user opens and every form they submit successfully. A random,
 * anonymous cookie tells repeat visits from the same browser apart.
 */
class RecordSiteVisit
{
    public const COOKIE = 'nir_visitor';

    private const BOTS = '/bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|monitor|curl|wget|python-requests|go-http-client|headless/i';

    /** Plain-language names for the pages and forms people use most. */
    private const ACTIVITIES = [
        'home' => 'Opened the home page',
        'tourism.map' => 'Browsed the interactive map',
        'tourism.explore' => 'Explored destinations by address',
        'tourism.destination' => 'Viewed a tourism spot',
        'tourism.business' => 'Viewed a tourism business',
        'tourism.enterprise-profile' => 'Viewed an enterprise profile',
        'tourism.reserve' => 'Made a reservation',
        'tourism.profile-reserve' => 'Made a reservation',
        'register' => 'Opened the LGU registration form',
        'register.store' => 'Submitted an LGU registration',
        'login' => 'Opened the sign-in page',
        'login.store' => 'Signed in',
        'super-admin.login' => 'Opened the NIR Tourism sign-in page',
        'super-admin.login.store' => 'Signed in to NIR Tourism',
        'logout' => 'Signed out',
        'tourist.login' => 'Opened the tourist sign-in page',
        'tourist.login.store' => 'Signed in as a tourist',
        'tourist.register' => 'Opened the tourist registration form',
        'tourist.register.store' => 'Registered as a tourist',
        'tourist.index' => 'Opened the tourist account',
        'tourist.trips.store' => 'Planned a trip',
        'tourist.reservations.index' => 'Viewed their reservations',
        'tourist.reservations.cancel' => 'Cancelled a reservation',
        'dashboard' => 'Opened the dashboard',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $route = $request->route()?->getName();
        if (! $route || preg_match(self::BOTS, (string) $request->userAgent())) {
            return $response;
        }

        $pageView = $request->isMethod('GET') && $response->isSuccessful()
            && ($response->headers->has('X-Inertia') || str_starts_with($response->headers->get('Content-Type', ''), 'text/html'))
            && ! $request->headers->has('X-Inertia-Partial-Component')
            && $request->header('Purpose') !== 'prefetch'
            && ! str_starts_with($request->header('Sec-Purpose', ''), 'prefetch');
        $action = ! $request->isMethodSafe() && ($response->isSuccessful() || $response->isRedirection())
            && ! ($request->hasSession() && $request->session()->has('errors'));
        if (! $pageView && ! $action) {
            return $response;
        }

        $visitor = $request->cookie(self::COOKIE);
        if (! is_string($visitor) || ! preg_match('/\A[A-Za-z0-9]{40}\z/', $visitor)) {
            $visitor = Str::random(40);
            $response->headers->setCookie(new Cookie(self::COOKIE, $visitor, now()->addYear(), '/', null,
                $request->isSecure(), true, false, Cookie::SAMESITE_LAX));
        }

        $ip = $request->ip();
        rescue(fn () => SiteVisit::query()->create([
            'visitor_key' => hash('sha256', $visitor),
            'user_id' => $request->user()?->getKey(),
            'method' => $request->method(),
            'route_name' => Str::limit($route, 250, ''),
            'path' => Str::limit('/'.ltrim($request->path(), '/'), 250, ''),
            'activity' => $this->activity($route, $pageView),
            'device' => $this->device((string) $request->userAgent()),
            'ip_address' => $ip && filter_var($ip, FILTER_VALIDATE_IP) ? $ip : null,
            'created_at' => now(),
        ]), report: false);

        return $response;
    }

    private function activity(string $route, bool $pageView): string
    {
        if (isset(self::ACTIVITIES[$route])) {
            return self::ACTIVITIES[$route];
        }

        $name = Str::of($route)->replaceMatches('/\.(index|show|edit|create|store|update|destroy)$/', '')
            ->replace(['.', '-', '_'], ' ')->squish()->lower()->toString();

        return Str::limit(($pageView ? 'Viewed ' : 'Updated ').$name, 155);
    }

    private function device(string $agent): string
    {
        return match (true) {
            (bool) preg_match('/ipad|tablet|android(?!.*mobi)/i', $agent) => 'Tablet',
            (bool) preg_match('/mobi|iphone|ipod|android/i', $agent) => 'Mobile',
            default => 'Desktop',
        };
    }
}
