<?php

namespace App\Services;

use App\Enums\AccountStatus;
use App\Enums\LguApplicationStatus;
use App\Enums\MembershipRole;
use App\Models\LguApplication;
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
            'lgu' => $query->whereIn('role', [MembershipRole::LguAdmin, MembershipRole::LguStaff]),
            'admin' => $query->where(fn (Builder $memberships) => $memberships
                ->where('role', MembershipRole::PlatformAdmin)
                ->orWhere(fn (Builder $regional) => $regional->where('role', MembershipRole::RegionalAdmin)
                    ->whereHas('organization.region', fn (Builder $regions) => $regions->where('psgc_code', LguApplications::REGION_CODE)))),
            default => $query,
        };
    }

    public function startPortalSession(User $user, bool $admin): bool
    {
        if ($admin && ! $user->hasVerifiedEmail()) {
            return false;
        }

        $portal = $admin ? 'admin' : 'lgu';
        $memberships = $this->eligible($user, $portal)->with('organization')->orderBy('id')->get()
            ->filter(fn ($member) => in_array($member->role, $member->organization->type->roles(), true));
        $preferredRole = $admin ? MembershipRole::RegionalAdmin : MembershipRole::LguAdmin;
        $membership = $memberships->firstWhere('role', $preferredRole) ?? $memberships->first();
        if (! $membership) {
            return false;
        }

        $this->request->session()->forget('url.intended');
        $this->request->session()->put(['tourism_portal' => $portal, 'active_membership_id' => $membership->id]);

        return true;
    }

    public function hasLguApplicationApproval(): bool
    {
        $membership = $this->membership();
        if (! $membership || ! in_array($membership->role, [MembershipRole::LguAdmin, MembershipRole::LguStaff], true)) {
            return false;
        }

        return LguApplication::query()->where('membership_id', $membership->id)->where('user_id', $membership->user_id)
            ->where('status', LguApplicationStatus::Approved)->exists();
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
}
