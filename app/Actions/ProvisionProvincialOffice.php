<?php

namespace App\Actions;

use App\Enums\AccountStatus;
use App\Enums\MembershipRole;
use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\Organization;
use App\Models\Province;
use App\Models\User;
use App\Services\Audit;
use App\Services\GovernmentScope;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ProvisionProvincialOffice
{
    public function __construct(
        private Audit $audit,
        private GovernmentScope $scope,
        private InvitationAdministration $invitations,
    ) {}

    /** @param array{province_id:int,officer_email:string} $data */
    public function handle(User $actor, array $data): Organization
    {
        return DB::transaction(function () use ($actor, $data) {
            Gate::authorize('provision-provincial-offices');
            DB::select('SELECT pg_advisory_xact_lock(1886304)');

            $province = $this->scope->provinces()->whereKey($data['province_id'])->lockForUpdate()->first();
            abort_unless($province instanceof Province, 403);

            $email = strtolower(trim($data['officer_email']));
            if (strtolower($actor->email) === $email) {
                throw ValidationException::withMessages(['officer_email' => 'Choose another officer. You cannot provision your own Provincial Tourism membership.']);
            }

            $account = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();
            if ($account && $account->status !== AccountStatus::Active) {
                throw ValidationException::withMessages(['officer_email' => 'This account is not active. A platform administrator must resolve its account status before invitation.']);
            }

            $organization = Organization::query()
                ->where('type', OrganizationType::Province)
                ->where('province_id', $province->id)
                ->lockForUpdate()
                ->first();

            if ($organization && (! $organization->is_active || $organization->verification_status !== VerificationStatus::Verified)) {
                throw ValidationException::withMessages(['province_id' => 'This province already has an unavailable office. A platform administrator must review that office before provisioning.']);
            }

            if (! $organization) {
                $organization = Organization::query()->create([
                    'name' => $province->name.' Provincial Tourism Office',
                    'type' => OrganizationType::Province,
                    'province_id' => $province->id,
                    'verification_status' => VerificationStatus::Verified,
                    'is_active' => true,
                    'verified_by' => $actor->id,
                    'verified_at' => now(),
                ]);
                $this->audit->record($actor, 'provincial_office.provisioned', $organization, $organization->id, ['province_id' => $province->id]);
            }

            $this->invitations->invite($actor, $organization, [
                'email' => $email,
                'role' => MembershipRole::ProvincialAdmin->value,
            ]);

            return $organization;
        });
    }
}
