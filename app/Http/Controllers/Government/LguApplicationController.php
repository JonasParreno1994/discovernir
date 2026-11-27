<?php

namespace App\Http\Controllers\Government;

use App\Actions\ReviewLguApplication;
use App\Enums\LguApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewLguApplicationRequest;
use App\Models\LguApplication;
use App\Services\LguApplications;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LguApplicationController extends Controller
{
    public function index(Request $request, LguApplications $applications): Response
    {
        $status = LguApplicationStatus::tryFrom(is_string($request->query('status')) ? $request->query('status') : '') ?? LguApplicationStatus::Pending;

        return Inertia::render('government/lgu-applications/index', $applications->queue($status->value));
    }

    public function show(LguApplication $application, LguApplications $applications): Response
    {
        return Inertia::render('government/lgu-applications/show', $applications->detail($application));
    }

    public function document(LguApplication $application): StreamedResponse
    {
        Gate::authorize('review', $application);
        $path = $application->verification_id_path;
        $disk = Storage::disk('lgu-verification');
        abort_unless($path && $disk->exists($path), 404);

        return $disk->download($path, 'verification-id.'.pathinfo($path, PATHINFO_EXTENSION), ['Cache-Control' => 'private, no-store']);
    }

    public function review(ReviewLguApplicationRequest $request, LguApplication $application, ReviewLguApplication $action): RedirectResponse
    {
        $action->review($request->user(), $application, $request->validated());

        return to_route('government.lgu-applications.show', $application)->with('success', 'Application decision saved.');
    }
}
