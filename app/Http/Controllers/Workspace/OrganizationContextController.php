<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\SwitchOrganizationRequest;
use App\Services\Audit;
use App\Services\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationContextController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('workspace/index');
    }

    public function store(SwitchOrganizationRequest $request, Audit $audit, OrganizationContext $context): RedirectResponse
    {
        $membership = $context->memberships($request->user())->with('organization')->whereKey($request->validated('membership_id'))->firstOrFail();
        abort_unless(in_array($membership->role, $membership->organization->type->roles(), true), 403);
        $request->session()->regenerate(true);
        $request->session()->put('active_membership_id', $membership->id);
        $audit->record($request->user(), 'context.switched', $membership, $membership->organization_id);

        return to_route('dashboard')->with('success', 'Active organization changed.');
    }
}
