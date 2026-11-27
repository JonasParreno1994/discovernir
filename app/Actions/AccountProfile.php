<?php

namespace App\Actions;

use App\Models\LguApplication;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AccountProfile
{
    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function update(User $user, array $data): void
    {
        DB::transaction(function () use ($user, $data) {
            $user->fill($data);
            if ($user->isDirty('email')) {
                $user->email_verified_at = null;
            }
            $user->save();
            $this->audit->record($user, 'account.profile_updated', $user);
        });
    }

    public function password(User $user, string $password): void
    {
        DB::transaction(function () use ($user, $password) {
            $user->update(['password' => $password]);
            $this->audit->record($user, 'account.password_updated', $user);
        });
    }

    public function delete(User $user): void
    {
        DB::transaction(function () use ($user) {
            DB::select('SELECT pg_advisory_xact_lock(1886301)');
            abort_if(OrganizationMembership::query()->where('user_id', $user->id)->where('role', 'platform_admin')->where('status', 'approved')->exists(), 403);
            $paths = LguApplication::query()->where('user_id', $user->id)->whereNotNull('verification_id_path')->pluck('verification_id_path')->all();
            $this->audit->record($user, 'account.deleted', $user);
            $user->delete();
            DB::afterCommit(fn () => Storage::disk('lgu-verification')->delete($paths));
        });
    }
}
