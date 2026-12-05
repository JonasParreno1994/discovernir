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

        return response()->json([
            ...$this->accounts->account($user, $recommendations, $applications),
            'user' => MobileTouristAuthController::userData($user),
        ]);
    }

    public function startTrip(StartTouristTripRequest $request): Response
    {
        $this->accounts->startTrip($request);

        return response()->noContent();
    }

    public function downloadQr(Request $request): Response
    {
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
