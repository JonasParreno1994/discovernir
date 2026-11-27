<?php

namespace App\Policies;

use App\Models\LguApplication;
use App\Models\User;
use App\Services\GovernmentScope;

class LguApplicationPolicy
{
    public function __construct(private GovernmentScope $scope) {}

    public function view(User $user, LguApplication $application): bool
    {
        return $application->user_id === $user->id || $this->review($user, $application);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasVerifiedEmail() && $this->scope->canApproveLguMemberships();
    }

    public function review(User $user, LguApplication $application): bool
    {
        return $this->viewAny($user) && $this->scope->containsLgu($application->lgu_id) && $application->user_id !== $user->id;
    }
}
