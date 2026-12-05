<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveTouristPreferencesRequest;
use App\Http\Requests\StartTouristTripRequest;
use App\Http\Requests\UpdateTouristOriginRequest;
use App\Services\LguApplications;
use App\Services\TouristAccounts;
use App\Services\TouristRecommendations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class MobileTouristAccountController extends Controller
{
    public function __construct(private TouristAccounts $accounts) {}

    public function show(Request $request, TouristRecommendations $recommendations, LguApplications $applications): JsonResponse
    {
        $user = $request->user();
        $data = MobileTouristAuthController::userData($user);
        $account = $this->accounts->account($user, $recommendations, $applications);
        if ($data['requiresTravelPreferences']) {
            $account['visitCode'] = null;
            $account['visitQr'] = null;
        }

        return response()->json([
            ...$account,
            'user' => $data,
            'requiresTravelPreferences' => $data['requiresTravelPreferences'],
        ]);
    }

    public function startTrip(StartTouristTripRequest $request): Response
    {
        $this->accounts->startTrip($request);

        return response()->noContent();
    }

    public function downloadQr(Request $request): Response
    {
        abort_if($request->user()->touristProfile?->requiresMobilePreferences() === true, 403, 'Finish setting up your travel preferences first.');

        return $this->accounts->downloadQr($request->user());
    }

    public function preferences(SaveTouristPreferencesRequest $request): Response
    {
        $this->accounts->savePreferences($request);

        return response()->noContent();
    }

    public function updateOrigin(UpdateTouristOriginRequest $request): Response
    {
        $this->accounts->updateOrigin($request);

        return response()->noContent();
    }
}
