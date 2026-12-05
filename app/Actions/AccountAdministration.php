<?php

namespace App\Actions;

use App\Models\MobileEnterpriseSession;
use App\Models\MobileTouristSession;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AccountAdministration
{
    public function __construct(private Audit $audit) {}

    /** @param array<string, mixed> $attributes */
    public function createTourist(User $actor, array $attributes, bool $skipEmailVerification): User
    {
        Gate::authorize('manage-accounts');

        return DB::transaction(function () use ($actor, $attributes, $skipEmailVerification) {
            $user = new User($attributes);
            if ($skipEmailVerification) {
                $user->forceFill(['email_verified_at' => now()]);
            }

            $this->saveAccount($user);
            $user->touristProfile()->create();
            $this->audit->record($actor, 'account.created', $user, null, [
                'email_verification_skipped' => $skipEmailVerification,
            ]);

            return $user;
        });
    }

    /** @param array<string, mixed> $attributes */
    public function updateDetails(User $actor, User $user, array $attributes, bool $skipEmailVerification): User
    {
        return DB::transaction(function () use ($actor, $user, $attributes, $skipEmailVerification) {
            $user = $this->lockManageableAccount($actor, $user);
            $previousEmail = $user->email;
            $user->fill(array_filter($attributes, static fn ($value) => $value !== null));
            $emailChanged = $user->isDirty('email');
            $credentialsChanged = $user->isDirty(['email', 'password']);

            if ($emailChanged) {
                $user->email_verified_at = null;
            }
            if ($skipEmailVerification && ! $user->hasVerifiedEmail()) {
                $user->forceFill(['email_verified_at' => now()]);
            }
            if ($credentialsChanged) {
                $user->setRememberToken(null);
            }

            $this->saveAccount($user);

            if ($credentialsChanged) {
                DB::table('sessions')->where('user_id', $user->id)->delete();
                MobileTouristSession::query()->where('user_id', $user->id)->delete();
                MobileEnterpriseSession::query()->where('user_id', $user->id)->delete();
                DB::table('password_reset_tokens')->whereIn('email', [$previousEmail, $user->email])->delete();
            }

            $changedFields = array_intersect(['name', 'email', 'password', 'email_verified_at'], array_keys($user->getChanges()));
            if ($changedFields !== []) {
                $this->audit->record($actor, 'account.details_updated', $user, null, [
                    'fields' => array_values($changedFields),
                    'email_verification_skipped' => $skipEmailVerification,
                ]);
            }

            return $user;
        });
    }

    /** @param array<string,mixed> $data */
    public function update(User $actor, User $user, array $data): void
    {
        DB::transaction(function () use ($actor, $user, $data) {
            $user = $this->lockManageableAccount($actor, $user);
            $user->forceFill(['status' => $data['status'], 'remember_token' => null])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            MobileTouristSession::query()->where('user_id', $user->id)->delete();
            MobileEnterpriseSession::query()->where('user_id', $user->id)->delete();
            $this->audit->record($actor, 'account.status_changed', $user, null, ['status' => $data['status'], 'reason' => $data['reason']]);
        });
    }

    private function lockManageableAccount(User $actor, User $user): User
    {
        abort_if($actor->is($user), 403);
        DB::select('SELECT pg_advisory_xact_lock(1886301)');
        Gate::authorize('manage-accounts');
        $user = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
        abort_if(Gate::denies('manage-platform') && $user->protectedAdminMemberships()->exists(), 403);

        return $user;
    }

    private function saveAccount(User $user): void
    {
        try {
            $user->save();
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'This email is already in use.']);
        }
    }
}
