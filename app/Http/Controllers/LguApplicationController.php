<?php

namespace App\Http\Controllers;

use App\Actions\SubmitLguApplication;
use App\Http\Requests\RegisterLguRequest;
use App\Services\LguApplications;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class LguApplicationController extends Controller
{
    public function create(LguApplications $applications): Response
    {
        return Inertia::render('auth/register', [
            ...$applications->geography(),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function store(RegisterLguRequest $request, SubmitLguApplication $action): RedirectResponse
    {
        $action->submit($request->validated());

        return to_route('register')->with('success', 'Your application is awaiting NIR Tourism approval. Sign in here once your account is approved.');
    }

    public function index(Request $request, LguApplications $applications): Response
    {
        return Inertia::render('lgu-applications/index', $applications->mine($request->user()));
    }
}
