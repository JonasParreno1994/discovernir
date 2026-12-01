<?php

namespace App\Policies;

use App\Enums\MembershipRole;
use App\Models\LguTourismEntry;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\OrganizationContext;
use Illuminate\Auth\Access\Response;

class LguTourismEntryPolicy
{
    public function __construct(private OrganizationContext $context) {}

    public function viewAny(User $user): bool
    {
        return in_array($this->context->membership()?->role, [MembershipRole::LguAdmin, MembershipRole::LguStaff], true);
    }

    public function publish(User $user): bool
    {
        return $this->context->membership()?->role === MembershipRole::LguAdmin;
    }

    public function canEdit(OrganizationMembership $membership, LguTourismEntry $entry): bool
    {
        return $membership->organization_id === $entry->organization_id
            && ($membership->role === MembershipRole::LguAdmin
                || ($membership->role === MembershipRole::LguStaff && ! $entry->is_public && $entry->created_by === $membership->user_id));
    }

    public function update(User $user, LguTourismEntry $entry): Response
    {
        $membership = $this->context->membership();
        if ($membership?->organization_id !== $entry->organization_id) {
            return Response::denyAsNotFound();
        }

        return $this->canEdit($membership, $entry) ? Response::allow() : Response::deny();
    }

    public function delete(User $user, LguTourismEntry $entry): Response
    {
        $membership = $this->context->membership();
        if ($membership?->organization_id !== $entry->organization_id) {
            return Response::denyAsNotFound();
        }

        return $membership->role === MembershipRole::LguAdmin ? Response::allow() : Response::deny();
    }
}
