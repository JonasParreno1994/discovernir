<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterTouristRequest;
use App\Http\Requests\SaveTouristPreferencesRequest;
use App\Http\Requests\StartTouristTripRequest;
use App\Http\Requests\UpdateTouristOriginRequest;
use App\Services\LguApplications;
use App\Services\OrganizationContext;
use App\Services\TouristAccounts;
use App\Services\TouristRecommendations;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class TouristAccountController extends Controller
{
    public function __construct(private TouristAccounts $accounts) {}

    public function create(): Response
    {
        return Inertia::render('tourist/register', $this->accounts->registrationForm());
    }

    public function store(RegisterTouristRequest $request, OrganizationContext $context): RedirectResponse
    {
        $user = $this->accounts->register($request);
        Auth::login($user);
        $context->startTouristPortal();
        $request->session()->forget('url.intended');
        rescue(fn () => $user->sendEmailVerificationNotification());

        return to_route('verification.notice');
    }

    public function show(Request $request, TouristRecommendations $recommendations, LguApplications $applications): Response
    {
        return Inertia::render('tourist/account', $this->accounts->account($request->user(), $recommendations, $applications));
    }

    public function startTrip(StartTouristTripRequest $request): RedirectResponse
    {
        $this->accounts->startTrip($request);

        return to_route('tourist.index')->with('success', 'New trip saved.');
    }

    public function downloadQr(Request $request): HttpResponse
    {
        return $this->accounts->downloadQr($request->user());
    }

    public function preferences(SaveTouristPreferencesRequest $request): RedirectResponse
    {
        $this->accounts->savePreferences($request);

        return to_route('tourist.index')->with('success', 'Travel preferences saved.');
    }

    public function updateOrigin(UpdateTouristOriginRequest $request): RedirectResponse
    {
        $this->accounts->updateOrigin($request);

        return to_route('tourist.index')->with('success', 'Place of origin saved.');
    }
}
