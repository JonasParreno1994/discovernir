<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterTouristRequest;
use App\Models\MobileTouristSession;
use App\Models\User;
use App\Notifications\VerifyMobileTouristEmail;
use App\Services\Audit;
use App\Services\TouristAccounts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class MobileTouristAuthController extends MobileAccountAuthController
{
    public function registration(TouristAccounts $accounts): JsonResponse
    {
        return response()->json($accounts->registrationForm());
    }

    public function register(RegisterTouristRequest $request, TouristAccounts $accounts, Audit $audit): JsonResponse
    {
        [$user, $token] = DB::transaction(function () use ($request, $accounts, $audit) {
            $user = $accounts->register($request, requirePreferences: true);
            $audit->record($user, 'auth.registered');

            return [$user, MobileTouristSession::issueFor($user)];
        });
        rescue(fn () => $this->sendVerification($user));

        return response()->json(['token' => $token, 'user' => self::userData($user)], 201);
    }

    /** @return array{id:int,name:string,email:string,email_verified:bool,requiresTravelPreferences:bool} */
    public static function userData(User $user): array
    {
        return [...parent::userData($user), 'requiresTravelPreferences' => $user->touristProfile?->requiresMobilePreferences() ?? false];
    }

    protected function sessionModel(): string
    {
        return MobileTouristSession::class;
    }

    protected function sendVerification(User $user): void
    {
        $user->notify(new VerifyMobileTouristEmail);
    }

    protected function passwordCredentials(string $email): array
    {
        return [
            ...parent::passwordCredentials($email),
            fn (Builder $query) => $query->whereHas('touristProfile'),
        ];
    }
}
