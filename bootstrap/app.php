<?php

use App\Actions\InvitationAdministration;
use App\Enums\MembershipRole;
use App\Http\Middleware\EnsureAccountActive;
use App\Http\Middleware\EnsureOfficeAccess;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RecordSiteVisit;
use App\Http\Middleware\RecordUserActivity;
use App\Http\Middleware\StartPageSession;
use App\Http\Middleware\ThrottlePublicAuthentication;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Session\Middleware\StartSession;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['verified' => EnsureOfficeAccess::class]);
        $middleware->redirectGuestsTo(fn (Request $request) => match (true) {
            $request->routeIs('tourist.*') => route('tourist.login'),
            $request->routeIs('enterprise.*') => route('enterprise.sign-in'),
            $request->routeIs('invitations.show')
                && app(InvitationAdministration::class)->findInvitation((string) $request->route('token'))?->role === MembershipRole::ProvincialAdmin => route('invitations.provincial-setup', ['token' => $request->route('token')]),
            default => route('login'),
        });
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(replace: [StartSession::class => StartPageSession::class], append: [
            EnsureAccountActive::class,
            RecordUserActivity::class,
            RecordSiteVisit::class,
            ThrottlePublicAuthentication::class,
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            $status = $response->getStatusCode();
            if (! $request->is('api/*') && ! $request->expectsJson() && in_array($status, [401, 403, 404, 410, 413, 419, 429, 500, 503], true) && ($status !== 500 || ! config('app.debug'))) {
                $messages = [401 => 'Please sign in', 403 => 'Access is restricted', 404 => 'Page not found', 410 => 'This invitation is no longer available', 413 => 'The upload is too large', 419 => 'Your session has expired', 429 => 'Too many requests', 500 => 'An unexpected error occurred', 503 => 'The service is temporarily unavailable'];
                $response = Inertia::render('errors/status', ['status' => $status, 'message' => $messages[$status]])->toResponse($request)->setStatusCode($status);
            }
            $response->headers->set('X-Content-Type-Options', 'nosniff');
            $response->headers->set('X-Frame-Options', 'DENY');
            $response->headers->set('Referrer-Policy', 'no-referrer');

            return $response;
        });
    })->create();
