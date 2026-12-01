<?php

namespace App\Policies;

use App\Enums\EnterpriseApplicationStatus;
use App\Enums\MembershipRole;
use App\Models\EnterpriseApplication;
use App\Models\User;
use App\Services\OrganizationContext;

class EnterpriseApplicationPolicy
{
    public function __construct(private OrganizationContext $context) {}

    public function view(User $user, EnterpriseApplication $application): bool
    {
        return $application->user_id === $user->id;
    }

    public function update(User $user, EnterpriseApplication $application): bool
    {
        return $this->view($user, $application) && $application->status === EnterpriseApplicationStatus::CorrectionsRequested;
    }

    public function viewQueue(User $user): bool
    {
        return $this->context->membership()?->role === MembershipRole::LguAdmin;
    }

    public function review(User $user, EnterpriseApplication $application): bool
    {
        return $this->viewQueue($user) && $this->context->membership()?->organization->lgu_id === $application->lgu_id;
    }

    public function decide(User $user, EnterpriseApplication $application): bool
    {
        return $user->id !== $application->user_id && $this->review($user, $application);
    }
}
