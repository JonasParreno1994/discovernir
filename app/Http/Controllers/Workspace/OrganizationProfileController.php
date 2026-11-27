<?php

namespace App\Http\Controllers\Workspace;

use App\Actions\OrganizationAdministration;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateWorkspaceOrganizationRequest;
use App\Models\Organization;
use App\Services\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationProfileController extends Controller
{
    public function show(int $organization, OrganizationContext $context): Response
    {
        $record = Organization::query()->forContext($context)->findOrFail($organization);
        Gate::authorize('view', $record);

        return Inertia::render('workspace/organization', ['organization' => $record, 'canUpdate' => Gate::allows('update', $record)]);
    }

    public function update(UpdateWorkspaceOrganizationRequest $request, Organization $organization, OrganizationAdministration $action): RedirectResponse
    {
        $action->profile($request->user(), $organization, $request->validated());

        return back()->with('success', 'Organization contact details updated.');
    }
}
