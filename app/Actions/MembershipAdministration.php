<?php

namespace App\Actions;

use App\Enums\EnterpriseApplicationStatus;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Models\EnterpriseApplication;
use App\Models\MobileEnterpriseSession;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\Audit;
use App\Services\MembershipPermissions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class MembershipAdministration
{
    public function __construct(private Audit $audit, private MembershipPermissions $permissions) {}

    /** @param array<string,mixed> $data */
    public function save(User $actor, Organization $organization, User $user, array $data, ?OrganizationMembership $membership = null): OrganizationMembership
    {
        return DB::transaction(function () use ($actor, $organization, $user, $data, $membership) {
            DB::select('SELECT pg_advisory_xact_lock(1886301)');
            $organization = Organization::query()->whereKey($organization->id)->lockForUpdate()->firstOrFail();
            $gate = Gate::forUser($actor);
            $gate->authorize('manage', [OrganizationMembership::class, $organization]);
            $role = MembershipRole::from($data['role']);
            $roles = $this->permissions->roles($organization);
            if ($user->id === $actor->id && ! $gate->allows('manage-platform')) {
                abort(403);
            }
            if (! in_array($role, $roles, true)) {
                abort(403);
            }
            if ($membership && ($membership->organization_id !== $organization->id || $membership->user_id === $actor->id || ! in_array($membership->role, $roles, true))) {
                abort(403);
            }
            if (! $membership && OrganizationMembership::query()->where('organization_id', $organization->id)->where('user_id', $user->id)->exists()) {
                throw ValidationException::withMessages(['email' => 'This account already has a membership. Update its existing assignment.']);
            }
            if ($organization->type === OrganizationType::Enterprise && $data['status'] === MembershipStatus::Approved->value) {
                User::query()->lockForUpdate()->findOrFail($user->id);
                if ($role !== MembershipRole::EnterpriseOwner || OrganizationMembership::query()->where('status', MembershipStatus::Approved)
                    ->whereIn('role', [MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff])
                    ->whereDoesntHave('organization.enterpriseApplication', fn ($query) => $query->where('status', EnterpriseApplicationStatus::Cancelled))
                    ->when($membership, fn ($query) => $query->whereKeyNot($membership->id))
                    ->where(fn ($query) => $query->where('user_id', $user->id)->orWhere('organization_id', $organization->id))->exists()
                    || EnterpriseApplication::query()->where('user_id', $user->id)
                        ->whereNotIn('status', [EnterpriseApplicationStatus::Rejected, EnterpriseApplicationStatus::Cancelled])->exists()) {
                    throw ValidationException::withMessages(['email' => 'Each enterprise and its owner account must have their own assignment.']);
                }
            }
            $values = ['role' => $role, 'status' => $data['status'], 'lgu_id' => $organization->lgu_id,
                'approved_by' => $data['status'] === MembershipStatus::Approved->value ? $actor->id : null,
                'approved_at' => $data['status'] === MembershipStatus::Approved->value ? now() : null];
            if ($membership) {
                $membership->update($values);
            } else {
                $membership = OrganizationMembership::query()->create([...$values, 'user_id' => $user->id, 'organization_id' => $organization->id]);
            }
            $this->audit->record($actor, 'membership.assigned', $membership, $organization->id, ['role' => $role->value, 'status' => $data['status']]);
            DB::table('sessions')->where('user_id', $user->id)->delete();
            if ($organization->type === OrganizationType::Enterprise) {
                MobileEnterpriseSession::query()->where('user_id', $user->id)->delete();
            }

            return $membership;
        });
    }
}
