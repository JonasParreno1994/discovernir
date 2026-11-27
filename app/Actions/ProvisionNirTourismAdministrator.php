<?php

namespace App\Actions;

use App\Enums\AccountStatus;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ProvisionNirTourismAdministrator
{
    public function __construct(private Audit $audit) {}

    public function handle(User $user, string $regionPsgcCode): OrganizationMembership
    {
        return DB::transaction(function () use ($user, $regionPsgcCode) {
            DB::select('SELECT pg_advisory_xact_lock(1886305)');
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($user->status !== AccountStatus::Active || ! $user->hasVerifiedEmail()) {
                throw ValidationException::withMessages(['email' => 'The administrator account must be active and email-verified.']);
            }

            $platformAdministrator = OrganizationMembership::query()->eligible($user)
                ->where('role', MembershipRole::PlatformAdmin)->exists();
            if (! $platformAdministrator) {
                throw ValidationException::withMessages(['email' => 'An approved technical platform administrator assignment is required.']);
            }

            $region = Region::query()->where('psgc_code', trim($regionPsgcCode))->lockForUpdate()->first();
            if (! $region) {
                throw ValidationException::withMessages(['region' => 'The region PSGC code was not found in the geographic registry.']);
            }

            $organization = Organization::query()->where('type', OrganizationType::Region)
                ->where('region_id', $region->id)->lockForUpdate()->first();
            if ($organization && (! $organization->is_active || $organization->verification_status !== VerificationStatus::Verified)) {
                throw ValidationException::withMessages(['region' => 'The existing regional office is unavailable. Review it before assigning NIR Tourism access.']);
            }
            if (! $organization) {
                $organization = Organization::query()->create([
                    'name' => $region->name.' Tourism Office',
                    'type' => OrganizationType::Region,
                    'region_id' => $region->id,
                    'verification_status' => VerificationStatus::Verified,
                    'is_active' => true,
                    'verified_by' => $user->id,
                    'verified_at' => now(),
                ]);
            }

            $membership = OrganizationMembership::query()->lockForUpdate()->firstOrNew([
                'organization_id' => $organization->id,
                'user_id' => $user->id,
            ]);
            if ($membership->exists && in_array($membership->status, [MembershipStatus::Suspended, MembershipStatus::Rejected], true)) {
                throw ValidationException::withMessages(['email' => 'A suspended or rejected NIR Tourism membership must be reviewed explicitly.']);
            }

            $changed = ! $membership->exists
                || $membership->role !== MembershipRole::RegionalAdmin
                || $membership->status !== MembershipStatus::Approved;
            if ($changed) {
                $membership->fill([
                    'role' => MembershipRole::RegionalAdmin,
                    'status' => MembershipStatus::Approved,
                    'lgu_id' => null,
                    'approved_by' => $user->id,
                    'approved_at' => now(),
                ])->save();
                $this->audit->record($user, 'nir_tourism.administrator_provisioned', $membership, $organization->id, ['region_id' => $region->id]);
                DB::table('sessions')->where('user_id', $user->id)->delete();
            }

            return $membership;
        });
    }
}
