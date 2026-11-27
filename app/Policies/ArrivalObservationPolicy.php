<?php

namespace App\Policies;

use App\Enums\MembershipRole;
use App\Enums\ObservationStatus;
use App\Models\ArrivalObservation;
use App\Models\User;
use App\Services\ArrivalAccess;
use App\Services\OrganizationContext;

class ArrivalObservationPolicy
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

    public function view(User $user, ArrivalObservation $observation): bool
    {
        return $this->access->canSee($observation);
    }

    public function submit(User $user, ArrivalObservation $observation): bool
    {
        return $this->access->owns($observation) && $observation->status === ObservationStatus::Draft && $this->canManage($user, $observation);
    }

    public function correct(User $user, ArrivalObservation $observation): bool
    {
        return $this->access->owns($observation) && in_array($observation->status, [ObservationStatus::Verified, ObservationStatus::Rejected], true) && $this->canManage($user, $observation);
    }

    public function review(User $user, ArrivalObservation $observation): bool
    {
        return $this->access->canReview() && $this->access->canSee($observation) && $observation->status === ObservationStatus::Submitted
            && $observation->created_by !== $user->id && $observation->submitted_by !== $user->id;
    }

    public function moderate(User $user): bool
    {
        return $this->access->canReview();
    }

    public function void(User $user, ArrivalObservation $observation): bool
    {
        return ($this->access->owns($observation) && $observation->status === ObservationStatus::Draft && $this->canManage($user, $observation))
            || $this->context->membership()?->role === MembershipRole::LguAdmin && $this->access->canSee($observation)
            && in_array($observation->status, [ObservationStatus::Draft, ObservationStatus::Submitted, ObservationStatus::Verified], true);
    }

    private function canManage(User $user, ArrivalObservation $observation): bool
    {
        return $observation->created_by === $user->id || in_array($this->context->membership()?->role, [MembershipRole::LguAdmin, MembershipRole::EnterpriseOwner], true);
    }
}
