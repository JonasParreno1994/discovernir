<?php

namespace App\Http\Controllers;

use App\Actions\InvitationAdministration;
use App\Actions\MembershipAdministration;
use App\Http\Requests\UpdateMembershipRequest;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\OrganizationMembership;
use App\Services\MembershipPermissions;
use App\Services\OrganizationContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class MobileEnterpriseMembersController extends Controller
{
    public function __construct(private OrganizationContext $context) {}

    public function index(Request $request, MembershipPermissions $permissions): JsonResponse
    {
        $organization = $this->manageableOrganization($request);
        $roles = $permissions->roles($organization);

        return response()->json([
            'organization' => $organization->only(['id', 'name']),
            'memberships' => $organization->memberships()->with('user:id,name,email')->orderBy('id')->paginate(20)
                ->through(fn (OrganizationMembership $membership) => [
                    'id' => $membership->id,
                    'role' => $membership->role->value,
                    'status' => $membership->status->value,
                    'user' => $membership->user->only(['id', 'name', 'email']),
                    'canEdit' => $membership->user_id !== $request->user()->id && in_array($membership->role, $roles, true),
                ]),
            'invitations' => OrganizationInvitation::query()->where('organization_id', $organization->id)
                ->whereNull('accepted_at')->whereNull('revoked_at')->where('expires_at', '>', now())
                ->orderBy('id')->get(['id', 'email', 'role', 'expires_at']),
            'roles' => array_map(fn ($role) => $role->value, $roles),
            // The shared invitation action prohibits invitations for enterprise organizations.
            'canInvite' => false,
        ]);
    }

    public function update(UpdateMembershipRequest $request, OrganizationMembership $membership, MembershipAdministration $action): Response
    {
        $organization = $this->manageableOrganization($request);
        abort_unless($membership->organization_id === $organization->id, 404);
        $action->save($request->user(), $organization, $membership->user, $request->validated(), $membership);

        return response()->noContent();
    }

    public function revoke(Request $request, OrganizationInvitation $invitation, InvitationAdministration $action): Response
    {
        $organization = $this->manageableOrganization($request);
        abort_unless($invitation->organization_id === $organization->id, 404);
        $action->revoke($request->user(), $invitation);

        return response()->noContent();
    }

    private function manageableOrganization(Request $request): Organization
    {
        $organization = $this->context->membership()?->organization;
        abort_unless($organization !== null, 403);
        Gate::forUser($request->user())->authorize('manage', [OrganizationMembership::class, $organization]);

        return $organization;
    }
}
