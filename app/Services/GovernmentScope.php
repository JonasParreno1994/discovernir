<?php

namespace App\Services;

use App\Enums\MembershipRole;
use App\Enums\OrganizationType;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\Province;
use Illuminate\Database\Eloquent\Builder;

class GovernmentScope
{
    public function __construct(private OrganizationContext $context) {}

    public function canReview(): bool
    {
        return in_array($this->context->membership()?->role, [MembershipRole::RegionalAdmin, MembershipRole::ProvincialAdmin], true);
    }

    public function canApproveLguMemberships(): bool
    {
        return $this->context->membership()?->role === MembershipRole::RegionalAdmin;
    }

    public function canProvisionProvincialOffices(): bool
    {
        return $this->context->portal() === null && $this->context->membership()?->role === MembershipRole::RegionalAdmin;
    }

    /** @return Builder<Province> */
    public function provinces(): Builder
    {
        $membership = $this->context->membership();

        return Province::query()->when(
            $membership?->role === MembershipRole::RegionalAdmin,
            fn (Builder $query) => $query->where('region_id', $membership->organization->region_id),
            fn (Builder $query) => $query->whereRaw('false'),
        );
    }

    /** @return Builder<Lgu> */
    public function lgus(): Builder
    {
        $membership = $this->context->membership();
        $query = Lgu::query();

        return match ($membership?->role) {
            MembershipRole::RegionalAdmin => $query->whereHas('province', fn ($province) => $province->where('region_id', $membership->organization->region_id)),
            // A reporting grant never confers review authority over an independent city.
            MembershipRole::ProvincialAdmin => $query->where('province_id', $membership->organization->province_id)->where('independent_admin_status', false),
            default => $query->whereRaw('false'),
        };
    }

    public function containsLgu(int $lguId): bool
    {
        return $this->canReview() && $this->lgus()->whereKey($lguId)->exists();
    }

    /** @return Builder<Organization> */
    public function offices(): Builder
    {
        return Organization::query()->available()->where('type', OrganizationType::Lgu)
            ->whereIn('lgu_id', $this->lgus()->select('id'));
    }

    /** @return Builder<Organization> */
    public function provincialOffices(): Builder
    {
        return Organization::query()->where('type', OrganizationType::Province)
            ->whereIn('province_id', $this->provinces()->select('id'));
    }

    public function canManageProvincialOffice(Organization $organization): bool
    {
        return $this->canProvisionProvincialOffices()
            && $organization->is_active
            && $organization->verification_status->value === 'verified'
            && $this->provincialOffices()->whereKey($organization->id)->exists();
    }

    public function canManageMemberships(Organization $organization): bool
    {
        return ($this->canApproveLguMemberships() && $this->offices()->whereKey($organization->id)->exists())
            || $this->canManageProvincialOffice($organization);
    }
}
