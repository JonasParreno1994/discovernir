<?php

namespace App\Policies;

use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\MembershipPermissions;

class OrganizationMembershipPolicy
{
    public function __construct(private MembershipPermissions $permissions) {}

    public function manage(User $user, Organization $organization): bool
    {
        return $this->permissions->roles($organization) !== [];
    }

    public function update(User $user, OrganizationMembership $membership): bool
    {
        return $membership->user_id !== $user->id && in_array($membership->role, $this->permissions->roles($membership->organization), true);
    }
}
