<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveEnterpriseApplicationRequest;
use App\Models\MobileEnterpriseSession;
use App\Models\User;
use App\Notifications\VerifyMobileEnterpriseEmail;
use App\Services\Audit;
use App\Services\EnterpriseApplications;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\Rules\Password;

class MobileEnterpriseAuthController extends MobileAccountAuthController
{
    public function registration(EnterpriseApplications $applications): JsonResponse
    {
        return response()->json([
            ...$applications->formOptions(),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function register(SaveEnterpriseApplicationRequest $request, EnterpriseApplications $applications, Audit $audit): JsonResponse
    {
        $application = $applications->save(null, $request->validated());
        $user = $application->applicant;
        $token = MobileEnterpriseSession::issueFor($user);
        $audit->record($user, 'auth.registered');
        rescue(fn () => $this->sendVerification($user));

        return response()->json(['token' => $token, 'user' => self::userData($user)], 201);
    }

    protected function sessionModel(): string
    {
        return MobileEnterpriseSession::class;
    }

    protected function sendVerification(User $user): void
    {
        $user->notify(new VerifyMobileEnterpriseEmail);
    }
}
