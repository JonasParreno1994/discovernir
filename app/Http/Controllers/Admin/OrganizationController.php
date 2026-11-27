<?php

namespace App\Http\Controllers\Admin;

use App\Actions\OrganizationAdministration;
use App\Enums\OrganizationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOrganizationRequest;
use App\Http\Requests\UpdateOrganizationRequest;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\Province;
use App\Models\Region;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/organizations/index', ['organizations' => Organization::query()->with(['lgu:id,name', 'province:id,name', 'region:id,name'])->orderBy('name')->paginate(20),
            'types' => array_values(array_filter(OrganizationType::cases(), fn ($t) => $t !== OrganizationType::Platform)), 'regions' => Region::query()->orderBy('name')->get(['id', 'name']), 'provinces' => Province::query()->orderBy('name')->get(['id', 'name']), 'lgus' => Lgu::query()->orderBy('name')->get(['id', 'name'])]);
    }

    public function store(StoreOrganizationRequest $request, OrganizationAdministration $action): RedirectResponse
    {
        $organization = $action->save($request->user(), $request->validated());

        return to_route('admin.organizations.show', $organization)->with('success', 'Organization created.');
    }

    public function show(Organization $organization): Response
    {
        return Inertia::render('admin/organizations/show', ['organization' => $organization, 'memberships' => $organization->memberships()->with('user:id,name,email')->orderBy('id')->paginate(20), 'roles' => array_map(fn ($r) => $r->value, $organization->type->roles())]);
    }

    public function update(UpdateOrganizationRequest $request, Organization $organization, OrganizationAdministration $action): RedirectResponse
    {
        $action->save($request->user(), $request->validated(), $organization);

        return back()->with('success', 'Organization verification and participation updated.');
    }
}
