<?php

namespace App\Services;

use App\Enums\MembershipRole;
use App\Enums\OrganizationType;
use App\Models\Organization;

class MembershipPermissions
{
    public function __construct(private OrganizationContext $context, private GovernmentScope $government) {}

    /** @return list<MembershipRole> */
    public function roles(Organization $organization): array
    {
        if ($organization->type === OrganizationType::Enterprise && $organization->enterpriseApplication()->exists()) {
            return [];
        }
        if ($this->context->isPlatformAdmin()) {
            return $organization->type->roles();
        }
        if ($this->government->canManageMemberships($organization)) {
            return match ($organization->type) {
                OrganizationType::Province => [MembershipRole::ProvincialAdmin, MembershipRole::ProvincialAnalyst],
                default => [MembershipRole::LguAdmin, MembershipRole::LguStaff],
            };
        }
        $membership = $this->context->membership();
        if ($membership?->organization_id !== $organization->id) {
            return [];
        }

        return match ($membership->role) {
            MembershipRole::LguAdmin => [MembershipRole::LguStaff],
            MembershipRole::EnterpriseOwner => [MembershipRole::EnterpriseStaff],
            default => [],
        };
    }
}
