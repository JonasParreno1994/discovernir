<?php

namespace App\Http\Controllers\Government;

use App\Http\Controllers\Controller;
use App\Services\GovernmentScope;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class LguMembershipController extends Controller
{
    public function index(GovernmentScope $scope): Response
    {
        Gate::authorize('manage-lgu-memberships');
        $offices = $scope->offices()->with('lgu.province')->withCount(['memberships as pending_memberships_count' => fn ($query) => $query->where('status', 'pending')])
            ->orderBy('name')->paginate(20);
        $offices->through(fn ($office) => ['id' => $office->id, 'name' => $office->name, 'lgu' => $office->lgu->name,
            'province' => $office->lgu->province->name, 'pending_memberships_count' => $office->pending_memberships_count]);

        return Inertia::render('government/lgu-memberships', ['offices' => $offices]);
    }
}
