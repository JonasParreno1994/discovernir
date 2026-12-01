<?php

namespace App\Policies;

use App\Enums\CatalogKind;
use App\Enums\MembershipRole;
use App\Enums\RevisionStatus;
use App\Models\CatalogListing;
use App\Models\User;
use App\Services\GovernmentScope;
use App\Services\OrganizationContext;

class CatalogListingPolicy
{
    public function __construct(private OrganizationContext $context, private GovernmentScope $government) {}

    public function viewAny(User $user, CatalogKind $kind): bool
    {
        if ($kind === CatalogKind::Enterprise && $this->context->portal() === 'lgu') {
            return false;
        }

        $role = $this->context->membership()?->role;

        return $kind === CatalogKind::Attraction
            ? in_array($role, [MembershipRole::LguAdmin, MembershipRole::LguStaff], true)
            : in_array($role, [MembershipRole::LguAdmin, MembershipRole::LguStaff, MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff], true);
    }

    public function create(User $user, CatalogKind $kind): bool
    {
        return $this->viewAny($user, $kind);
    }

    public function view(User $user, CatalogListing $listing): bool
    {
        return $this->viewAny($user, $listing->kind) && $this->context->membership()?->organization_id === $listing->organization_id;
    }

    public function update(User $user, CatalogListing $listing): bool
    {
        if (! $this->view($user, $listing)) {
            return false;
        }

        return $this->mayUpdate($user, $listing, $this->context->membership()?->role);
    }

    public function mayUpdate(User $user, CatalogListing $listing, ?MembershipRole $role): bool
    {
        return $this->mayDelete($role)
            || $listing->latestRevision?->created_by === $user->id;
    }

    public function delete(User $user, CatalogListing $listing): bool
    {
        return $this->view($user, $listing) && $this->mayDelete($this->context->membership()?->role);
    }

    public function mayDelete(?MembershipRole $role): bool
    {
        return in_array($role, [MembershipRole::LguAdmin, MembershipRole::EnterpriseOwner], true);
    }

    public function publishAttractions(User $user): bool
    {
        return $this->context->membership()?->role === MembershipRole::LguAdmin;
    }

    public function publish(User $user, CatalogListing $listing): bool
    {
        return $this->managePublicAttraction($user, $listing)
            && ($listing->latestRevision?->status === RevisionStatus::Draft
                || ($listing->latestRevision?->status === RevisionStatus::Submitted && $listing->latestRevision->submitted_by === $user->id));
    }

    public function managePublicAttraction(User $user, CatalogListing $listing): bool
    {
        return $listing->kind === CatalogKind::Attraction && $this->view($user, $listing) && $this->publishAttractions($user);
    }

    public function moderate(User $user): bool
    {
        return $this->context->membership()?->role === MembershipRole::LguAdmin || $this->government->canReview();
    }

    public function viewReview(User $user, CatalogListing $listing): bool
    {
        $membership = $this->context->membership();
        if ($listing->kind === CatalogKind::Enterprise && $this->context->portal() !== null
            && ! ($membership?->role === MembershipRole::LguAdmin && $listing->organization->enterpriseApplication()->exists())) {
            return false;
        }

        $inScope = $membership?->role === MembershipRole::LguAdmin
            ? $membership->organization->lgu_id === $listing->lgu_id
            : $this->government->containsLgu($listing->lgu_id);

        return $this->moderate($user) && $inScope
            && $listing->organization->is_active && $listing->organization->verification_status->value === 'verified'
            && ($listing->latestRevision?->status === RevisionStatus::Submitted || $listing->published_revision_id !== null);
    }

    public function review(User $user, CatalogListing $listing): bool
    {
        return $this->viewReview($user, $listing) && $listing->latestRevision?->status === RevisionStatus::Submitted
            && $listing->latestRevision->created_by !== $user->id && $listing->latestRevision->submitted_by !== $user->id
            && ! in_array($user->id, $listing->latestRevision->contributor_ids, true);
    }

    public function withdraw(User $user, CatalogListing $listing): bool
    {
        return $listing->published_revision_id !== null && ($this->delete($user, $listing)
            || ($this->context->membership()?->role === MembershipRole::LguAdmin && $this->viewReview($user, $listing)));
    }
}
