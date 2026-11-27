<?php

namespace App\Policies;

use App\Models\ReportingGrant;
use App\Models\User;
use App\Services\ArrivalAccess;

class ReportingGrantPolicy
{
    public function __construct(private ArrivalAccess $access) {}

    public function viewAny(User $user): bool
    {
        return $this->access->canManageGrants();
    }

    public function create(User $user): bool
    {
        return $this->access->canManageGrants();
    }

    public function revoke(User $user, ReportingGrant $grant): bool
    {
        return $this->access->canManageGrants() && $grant->organization_id === $this->access->organization()->id;
    }
}
