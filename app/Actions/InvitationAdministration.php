<?php

namespace App\Actions;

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
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InvitationAdministration
{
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
            Notification::route('mail', $email)->notify((new OrganizationInvited($organization->name, $token))->afterCommit());
        });
    }

    public function resolve(User $user, string $token): OrganizationInvitation
    {
        abort_unless(preg_match('/^[A-Za-z0-9]{64}$/D', $token) === 1, 404);
        $invite = OrganizationInvitation::query()->with('organization')->where('token_hash', hash('sha256', $token))->firstOrFail();
        abort_if($invite->organization->type === OrganizationType::Enterprise, 403);
        abort_unless(strtolower($user->email) === $invite->email && $user->status === AccountStatus::Active, 403);
        abort_if($invite->accepted_at || $invite->revoked_at || $invite->expires_at->isPast(), 410);
        abort_unless($invite->organization->is_active && $invite->organization->verification_status->value === 'verified' && in_array($invite->role, $invite->organization->type->roles(), true), 403);

        return $invite;
    }

    public function accept(User $user, string $token): void
    {
        DB::transaction(function () use ($user, $token) {
            $invite = $this->resolve($user, $token);
            Organization::query()->whereKey($invite->organization_id)->lockForUpdate()->firstOrFail();
            $invite = OrganizationInvitation::query()->lockForUpdate()->findOrFail($invite->id);
            abort_if($invite->accepted_at || $invite->revoked_at || $invite->expires_at->isPast(), 410);
            if (OrganizationMembership::query()->where('organization_id', $invite->organization_id)->where('user_id', $user->id)->exists()) {
                throw ValidationException::withMessages(['invitation' => 'This account already has a membership. Contact your administrator.']);
            }
            $membership = OrganizationMembership::query()->create(['organization_id' => $invite->organization_id, 'user_id' => $user->id, 'lgu_id' => $invite->organization->lgu_id, 'role' => $invite->role, 'status' => MembershipStatus::Pending]);
            $invite->update(['accepted_at' => now()]);
            $this->audit->record($user, 'invitation.accepted', $membership, $invite->organization_id);
        });
    }

    public function revoke(User $actor, OrganizationInvitation $invite): void
    {
        DB::transaction(function () use ($actor, $invite) {
            Gate::authorize('manage', [OrganizationMembership::class, $invite->organization]);
            $invite->update(['revoked_at' => now()]);
            $this->audit->record($actor, 'invitation.revoked', $invite, $invite->organization_id);
        });
    }
}
