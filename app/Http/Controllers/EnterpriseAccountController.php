<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveEnterpriseApplicationRequest;
use App\Services\EnterpriseApplications;
use App\Services\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class EnterpriseAccountController extends Controller
{
    public function create(EnterpriseApplications $applications): Response
    {
        return Inertia::render('enterprise/account', [
            ...$applications->formOptions(),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function store(SaveEnterpriseApplicationRequest $request, OrganizationContext $context, EnterpriseApplications $applications): RedirectResponse
    {
        $application = $applications->save(null, $request->validated());
        $user = $application->applicant;
        Auth::login($user);
        $context->startEnterprisePortal($user);
        $request->session()->forget('url.intended');
        rescue(fn () => $user->sendEmailVerificationNotification());

        return to_route('verification.notice')->with('success', 'Application submitted to the selected LGU.');
    }
}
