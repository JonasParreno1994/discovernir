<?php

namespace App\Policies;

use App\Enums\MembershipRole;
use App\Models\IngestionBatch;
use App\Models\User;
use App\Services\ArrivalAccess;
use App\Services\OrganizationContext;

class IngestionBatchPolicy
{
    public function __construct(private ArrivalAccess $access, private OrganizationContext $context) {}

    public function viewAny(User $user): bool
    {
        return $this->access->canEnter();
    }

    public function create(User $user): bool
    {
        return $this->access->canEnter();
    }

    public function view(User $user, IngestionBatch $batch): bool
    {
        return $this->access->canEnter() && $batch->organization_id === $this->access->organization()->id;
    }

    public function commit(User $user, IngestionBatch $batch): bool
    {
        return $this->view($user, $batch) && ($batch->created_by === $user->id || in_array($this->context->membership()?->role, [MembershipRole::LguAdmin, MembershipRole::EnterpriseOwner], true));
    }

    public function reverse(User $user, IngestionBatch $batch): bool
    {
        return $this->view($user, $batch) && $this->access->canReview();
    }
}
