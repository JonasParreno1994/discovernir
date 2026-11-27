<?php

namespace App\Actions;

use App\Enums\AccountStatus;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class ProvisionPlatformAdministrator
{
    public function __construct(private Audit $audit) {}

    public function __invoke(string $email, ?string $name = null, ?string $password = null, bool $allowExisting = false, bool $resetPassword = false, bool $allowLocalPassword = false): User
    {
        if ($allowLocalPassword && ! app()->environment('local')) {
            throw ValidationException::withMessages(['password' => 'The local administrator password exception is only available in the local environment.']);
        }
        $email = strtolower($email);
        Validator::make(['email' => $email], ['email' => ['required', 'email', 'max:255']])->validate();

        return DB::transaction(function () use ($email, $name, $password, $allowExisting, $resetPassword, $allowLocalPassword): User {
            DB::select('SELECT pg_advisory_xact_lock(1886301)');
            $user = User::query()->where('email', $email)->lockForUpdate()->first();
            if ($user && ! $allowExisting) {
                throw ValidationException::withMessages(['email' => 'Account exists; use --existing to explicitly promote it.']);
            }
            if ($user && $user->status !== AccountStatus::Active) {
                throw ValidationException::withMessages(['email' => 'Suspended accounts must be restored by an active administrator.']);
            }
            if (! $user || $resetPassword) {
                $passwordRule = Password::min(12);
                if (! $allowLocalPassword) {
                    $passwordRule->mixedCase()->numbers()->symbols();
                }
                Validator::make(['password' => $password], ['password' => ['required', 'string', $passwordRule]])->validate();
            }
            if (! $user) {
                Validator::make(['name' => $name], ['name' => ['required', 'string', 'max:255']])->validate();
                $user = User::query()->create(['email' => $email, 'name' => $name, 'password' => $password]);
            }
            $changed = $user->wasRecentlyCreated;
            if ($resetPassword && ! $user->wasRecentlyCreated && ! Hash::check((string) $password, $user->password)) {
                $user->forceFill(['password' => $password, 'remember_token' => null])->save();
                DB::table('sessions')->where('user_id', $user->id)->delete();
                $this->audit->record($user, 'account.password_updated', $user);
            }
            if (! $user->hasVerifiedEmail()) {
                $user->forceFill(['email_verified_at' => now()])->save();
                $changed = true;
            }

            $organization = Organization::query()->firstOrCreate(['type' => OrganizationType::Platform], [
                'name' => 'Discover NIR platform administration', 'is_active' => true,
                'verification_status' => VerificationStatus::Verified, 'verified_by' => $user->id, 'verified_at' => now(),
            ]);
            if (! $organization->is_active || $organization->verification_status !== VerificationStatus::Verified) {
                throw ValidationException::withMessages(['email' => 'The platform organization must be active and verified.']);
            }
            $membership = OrganizationMembership::query()->lockForUpdate()->firstOrNew(['organization_id' => $organization->id, 'user_id' => $user->id]);
            if ($membership->exists && in_array($membership->status, [MembershipStatus::Suspended, MembershipStatus::Rejected], true)) {
                throw ValidationException::withMessages(['email' => 'Suspended or rejected memberships must be restored by an active administrator.']);
            }
            if (! $membership->exists || $membership->role !== MembershipRole::PlatformAdmin || $membership->status !== MembershipStatus::Approved) {
                $membership->fill(['role' => MembershipRole::PlatformAdmin, 'status' => MembershipStatus::Approved,
                    'approved_by' => $user->id, 'approved_at' => now()])->save();
                $changed = true;
            }
            if ($changed) {
                $this->audit->record($user, 'administrator.bootstrapped', $membership, $organization->id);
            }

            return $user;
        });
    }
}
