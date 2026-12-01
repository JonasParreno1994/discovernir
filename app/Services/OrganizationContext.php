<?php

namespace App\Services;

use App\Enums\AccountStatus;
use App\Enums\EnterpriseApplicationStatus;
use App\Enums\MembershipRole;
use App\Models\OrganizationMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class OrganizationContext
{
    public function __construct(private Request $request) {}

    /** @return Builder<OrganizationMembership> */
    public function memberships(User $user): Builder
    {
        return $this->eligible($user, $this->portal());
    }

    public function portal(): ?string
    {
        return $this->request->session()->get('tourism_portal');
    }

    /** @return Builder<OrganizationMembership> */
    private function eligible(User $user, ?string $portal): Builder
    {
        $query = OrganizationMembership::query()->eligible($user);

        return match ($portal) {
            'tourist' => $query->whereRaw('1 = 0'),
            'enterprise' => $query->whereIn('role', [MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff]),
            'lgu' => $query->whereIn('role', [MembershipRole::LguAdmin, MembershipRole::LguStaff]),
            'admin' => $query->where(fn (Builder $memberships) => $memberships
                ->where('role', MembershipRole::PlatformAdmin)
                ->orWhere(fn (Builder $regional) => $regional->where('role', MembershipRole::RegionalAdmin)
                    ->whereHas('organization.region', fn (Builder $regions) => $regions->where('psgc_code', LguApplications::REGION_CODE)))
                ->orWhere(fn (Builder $provincial) => $provincial->where('role', MembershipRole::ProvincialAdmin)
                    ->whereHas('organization.province.region', fn (Builder $regions) => $regions->where('psgc_code', LguApplications::REGION_CODE)))),
            default => $query,
        };
    }

    public function startPortalSession(User $user, bool $admin): bool
    {
        $portal = $admin ? 'admin' : 'lgu';
        $memberships = $this->eligible($user, $portal)->with('organization')->orderBy('id')->get()
            ->filter(fn ($member) => in_array($member->role, $member->organization->type->roles(), true));
        $preferredRole = $admin ? MembershipRole::RegionalAdmin : MembershipRole::LguAdmin;
        $membership = $memberships->firstWhere('role', $preferredRole)
            ?? $memberships->firstWhere('role', MembershipRole::PlatformAdmin)
            ?? $memberships->first();
        if (! $membership) {
            return false;
        }

        $this->request->session()->forget('url.intended');
        $this->request->session()->put(['tourism_portal' => $portal, 'active_membership_id' => $membership->id]);

        return true;
    }

    public function startEnterprisePortal(User $user): void
    {
        $membership = $this->eligible($user, 'enterprise')->whereHas('organization', fn ($query) => $query->where('type', 'enterprise'))
            ->orderBy('id')->first();
        $this->request->session()->forget('active_membership_id');
        $this->request->session()->put(['tourism_portal' => 'enterprise', 'url.intended' => route('enterprise.index')]);
        if ($membership) {
            $this->request->session()->put('active_membership_id', $membership->id);
        }
    }

    public function startTouristPortal(): void
    {
        $session = $this->request->session();

        $session->forget('active_membership_id');
        $session->put(['tourism_portal' => 'tourist', 'url.intended' => route('tourist.index')]);
    }

    public function hasEnterpriseApplicationApproval(): bool
    {
        $membership = $this->membership();

        return $membership?->role === MembershipRole::EnterpriseOwner
            && $membership->organization->enterpriseApplication()->where('user_id', $membership->user_id)
                ->where('status', EnterpriseApplicationStatus::Approved)->exists();
    }

    public function canRecordGuestVisits(?OrganizationMembership $membership): bool
    {
        return $membership && in_array($membership->role, [MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff], true)
            && $membership->organization->enterpriseApplication()->where('status', EnterpriseApplicationStatus::Approved)->exists();
    }

    public function canViewEnterpriseArrivals(?OrganizationMembership $membership): bool
    {
        return $membership && $membership->organization->lgu_id !== null
            && in_array($membership->role, [MembershipRole::LguAdmin, MembershipRole::LguStaff], true);
    }

    public function membership(): ?OrganizationMembership
    {
        $user = $this->request->user();
        if (! $user || $user->status !== AccountStatus::Active || ! $this->request->hasSession()) {
            return null;
        }
        $id = $this->request->session()->get('active_membership_id');
        if (! is_numeric($id)) {
            return null;
        }
        $membership = $this->memberships($user)->with('organization')->find((int) $id);
        if (! $membership || ! in_array($membership->role, $membership->organization->type->roles(), true)) {
            $this->request->session()->forget('active_membership_id');

            return null;
        }

        return $membership;
    }

    public function isPlatformAdmin(): bool
    {
        return $this->membership()?->role === MembershipRole::PlatformAdmin;
    }

    public function isNirTourismAdmin(): bool
    {
        $membership = $this->membership();

        return $membership?->role === MembershipRole::RegionalAdmin
            && $membership->organization->region?->psgc_code === LguApplications::REGION_CODE;
    }
}
