<?php

namespace App\Http\Controllers\Admin;

use App\Actions\MembershipAdministration;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMembershipRequest;
use App\Http\Requests\UpdateMembershipRequest;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use Illuminate\Http\RedirectResponse;

class MembershipController extends Controller
{
    public function store(StoreMembershipRequest $request, Organization $organization, MembershipAdministration $action): RedirectResponse
    {
        $action->save($request->user(), $organization, User::query()->where('email', $request->validated('email'))->firstOrFail(), $request->validated());

        return back()->with('success', 'Membership assigned.');
    }

    public function update(UpdateMembershipRequest $request, Organization $organization, OrganizationMembership $membership, MembershipAdministration $action): RedirectResponse
    {
        $action->save($request->user(), $organization, $membership->user, $request->validated(), $membership);

        return back()->with('success', 'Membership updated; existing sessions revoked.');
    }
}
