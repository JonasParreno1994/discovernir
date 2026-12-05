<?php

namespace App\Actions;

use App\Concerns\PasswordValidationRules;
use App\Enums\AccountStatus;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Notifications\OrganizationInvited;
use App\Services\Audit;
use App\Services\MembershipPermissions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InvitationAdministration
{
    use PasswordValidationRules;

    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function invite(User $actor, Organization $organization, array $data): void
    {
        abort_if($organization->type === OrganizationType::Enterprise, 403);
        $token = Str::random(64);
        DB::transaction(function () use ($actor, $organization, $data, $token) {
            Organization::query()->whereKey($organization->id)->lockForUpdate()->firstOrFail();
            Gate::authorize('manage', [OrganizationMembership::class, $organization]);
            abort_unless(in_array(MembershipRole::tryFrom($data['role']), app(MembershipPermissions::class)->roles($organization), true), 403);
            $email = strtolower($data['email']);
            if (OrganizationMembership::query()->where('organization_id', $organization->id)->whereHas('user', fn ($q) => $q->where('email', $email))->exists()) {
                throw ValidationException::withMessages(['email' => 'This account already has an assignment. Update its membership.']);
            }
            $invite = OrganizationInvitation::query()->updateOrCreate(['organization_id' => $organization->id, 'email' => $email], ['role' => $data['role'], 'token_hash' => hash('sha256', $token), 'invited_by' => $actor->id, 'expires_at' => now()->addDays(7), 'accepted_at' => null, 'revoked_at' => null]);
            $this->audit->record($actor, 'invitation.created', $invite, $organization->id, ['role' => $data['role']]);
            Notification::route('mail', $email)->notify((new OrganizationInvited($organization->name, $token, $invite->role === MembershipRole::ProvincialAdmin))->afterCommit());
        });
    }

    public function resolve(User $user, string $token): OrganizationInvitation
    {
        $invite = $this->findInvitation($token);
        abort_unless($invite !== null, 404);
        abort_if($invite->organization->type === OrganizationType::Enterprise, 403);
        abort_unless(strtolower($user->email) === $invite->email && $user->status === AccountStatus::Active, 403);
        $this->ensureAvailable($invite);

        return $invite;
    }

    public function findInvitation(string $token): ?OrganizationInvitation
    {
        if (preg_match('/^[A-Za-z0-9]{64}$/D', $token) !== 1) {
            return null;
        }

        return OrganizationInvitation::query()->where('token_hash', hash('sha256', $token))->first();
    }

    public function provincialSetup(string $token): OrganizationInvitation
    {
        $invite = $this->findInvitation($token);
        abort_unless($invite?->role === MembershipRole::ProvincialAdmin
            && $invite->organization->type === OrganizationType::Province, 404);
        $this->ensureAvailable($invite);

        return $invite;
    }

    /** @param array<string,mixed> $input */
    public function activateProvincialOfficer(string $token, array $input): void
    {
        DB::transaction(function () use ($token, $input) {
            $invite = $this->lockInvitation($this->provincialSetup($token));
            $user = User::query()->where('email', $invite->email)->lockForUpdate()->first();

            if (! $user) {
                $data = Validator::make($input, [
                    'name' => ['required', 'string', 'max:255'],
                    'password' => $this->passwordRules(),
                ])->validate();
                $user = User::query()->createOrFirst(['email' => $invite->email], [
                    'name' => $data['name'],
                    'password' => $data['password'],
                ]);
            }

            abort_unless($user->status === AccountStatus::Active, 403);
            $credentials = Validator::make($input, ['password' => ['required', 'string']])->validate();
            if (! $user->wasRecentlyCreated && ! Hash::check($credentials['password'], $user->password)) {
                throw ValidationException::withMessages(['password' => 'Enter the current password for the invited account.']);
            }

            if (! $user->hasVerifiedEmail()) {
                $user->markEmailAsVerified();
                $this->audit->record($user, 'auth.email_verified');
            }
            $this->acceptMembership($user, $invite);
        });
    }

    public function accept(User $user, string $token): void
    {
        DB::transaction(function () use ($user, $token) {
            $invite = $this->lockInvitation($this->resolve($user, $token));
            $this->acceptMembership($user, $invite);
        });
    }

    private function ensureAvailable(OrganizationInvitation $invite): void
    {
        abort_if($invite->accepted_at || $invite->revoked_at || $invite->expires_at->isPast(), 410);
        abort_unless($invite->organization->is_active && $invite->organization->verification_status->value === 'verified'
            && in_array($invite->role, $invite->organization->type->roles(), true), 403);
    }

    private function lockInvitation(OrganizationInvitation $invite): OrganizationInvitation
    {
        $organization = Organization::query()->whereKey($invite->organization_id)->lockForUpdate()->firstOrFail();
        $locked = OrganizationInvitation::query()->where('token_hash', $invite->token_hash)->lockForUpdate()->findOrFail($invite->id);
        $locked->setRelation('organization', $organization);
        $this->ensureAvailable($locked);

        return $locked;
    }

    private function acceptMembership(User $user, OrganizationInvitation $invite): void
    {
        if ($user->memberships()->where('organization_id', $invite->organization_id)->exists()) {
            throw ValidationException::withMessages(['invitation' => 'This account already has a membership. Contact your administrator.']);
        }
        $membership = $user->memberships()->create(['organization_id' => $invite->organization_id, 'lgu_id' => $invite->organization->lgu_id, 'role' => $invite->role, 'status' => MembershipStatus::Pending]);
        $invite->update(['accepted_at' => now()]);
        $this->audit->record($user, 'invitation.accepted', $membership, $invite->organization_id);
    }

    public function revoke(User $actor, OrganizationInvitation $invite): void
    {
        DB::transaction(function () use ($actor, $invite) {
            Gate::forUser($actor)->authorize('manage', [OrganizationMembership::class, $invite->organization]);
            $invite->update(['revoked_at' => now()]);
            $this->audit->record($actor, 'invitation.revoked', $invite, $invite->organization_id);
        });
    }
}
