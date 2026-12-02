<?php

namespace App\Broadcasting;

use App\Enums\EnterpriseApplicationStatus;
use App\Enums\MembershipRole;
use App\Models\OrganizationMembership;
use App\Models\User;

/**
 * Live reservation updates for an enterprise. Matches who may open the
 * enterprise Offers page: the approved owner of an approved enterprise.
 */
class EnterpriseReservationsChannel
{
    public function join(User $user, string $organization): bool
    {
        if (! ctype_digit($organization)) {
            return false;
        }

        return OrganizationMembership::query()->eligible($user)
            ->where('organization_id', (int) $organization)
            ->where('role', MembershipRole::EnterpriseOwner)
            ->whereHas('organization.enterpriseApplication', fn ($applications) => $applications
                ->where('user_id', $user->id)->where('status', EnterpriseApplicationStatus::Approved))
            ->exists();
    }
}
