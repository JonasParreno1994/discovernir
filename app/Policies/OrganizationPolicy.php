<?php

namespace App\Policies;

use App\Enums\MembershipRole;
use App\Models\Organization;
use App\Models\User;
use App\Services\OrganizationContext;

class OrganizationPolicy
{
    public function __construct(private OrganizationContext $context) {}

    public function viewAny(User $user): bool
    {
        return $this->context->isPlatformAdmin();
    }

    public function create(User $user): bool
    {
        return $this->context->isPlatformAdmin();
    }

    public function view(User $user, Organization $organization): bool
    {
        return $this->context->membership()?->organization_id === $organization->id;
    }

    public function update(User $user, Organization $organization): bool
    {
        return $this->view($user, $organization) && in_array($this->context->membership()?->role, [MembershipRole::LguAdmin, MembershipRole::EnterpriseOwner], true);
    }
}
