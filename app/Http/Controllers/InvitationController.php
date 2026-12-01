<?php

namespace App\Http\Controllers;

use App\Actions\InvitationAdministration;
use App\Http\Requests\AcceptInvitationRequest;
use App\Http\Requests\RevokeInvitationRequest;
use App\Http\Requests\StoreInvitationRequest;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\MembershipPermissions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class InvitationController extends Controller
{
    public function members(Organization $organization): Response
    {
        Gate::authorize('manage', [OrganizationMembership::class, $organization]);
        $roles = app(MembershipPermissions::class)->roles($organization);

        return Inertia::render('workspace/members', ['organization' => $organization, 'memberships' => $organization->memberships()->with('user:id,name,email')->orderBy('id')->paginate(20),
            'invitations' => OrganizationInvitation::query()->where('organization_id', $organization->id)->whereNull('accepted_at')->whereNull('revoked_at')->where('expires_at', '>', now())->orderBy('id')->get(['id', 'email', 'role', 'expires_at']), 'roles' => array_map(fn ($r) => $r->value, $roles)]);
    }

    public function store(StoreInvitationRequest $request, Organization $organization, InvitationAdministration $action): RedirectResponse
    {
        $action->invite($request->user(), $organization, $request->validated());

        return back()->with('success', 'Invitation queued. Acceptance will require membership approval.');
    }

    public function show(Request $request, string $token, InvitationAdministration $action): Response
    {
        $invite = $action->resolve($request->user(), $token);

        return Inertia::render('invitations/show', ['organizationName' => $invite->organization->name, 'role' => $invite->role->value, 'token' => $token]);
    }

    public function accept(AcceptInvitationRequest $request, string $token, InvitationAdministration $action): RedirectResponse
    {
        $action->accept($request->user(), $token);
        $request->session()->regenerate(true);

        return to_route('workspace.index')->with('success', 'Invitation accepted. Your membership is pending approval.');
    }

    public function provincialSetup(string $token, InvitationAdministration $action): Response
    {
        $invitation = $action->provincialSetup($token);

        return Inertia::render('auth/provincial-invitation', [
            'organizationName' => $invitation->organization->name,
            'email' => $invitation->email,
            'existingAccount' => User::query()->where('email', $invitation->email)->exists(),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
            'token' => $token,
        ]);
    }

    public function activateProvincialOfficer(Request $request, string $token, InvitationAdministration $action): RedirectResponse
    {
        $action->activateProvincialOfficer($token, $request->only(['name', 'password', 'password_confirmation']));

        return to_route('super-admin.login')->with('success', 'Invitation accepted. You can sign in after NIR Tourism approves your Provincial Tourism membership.');
    }

    public function revoke(RevokeInvitationRequest $request, Organization $organization, int $invitation, InvitationAdministration $action): RedirectResponse
    {
        $invite = OrganizationInvitation::query()->where('organization_id', $organization->id)->findOrFail($invitation);
        $action->revoke($request->user(), $invite);

        return back()->with('success', 'Invitation revoked.');
    }
}
