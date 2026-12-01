<?php

namespace App\Actions;

use App\Models\User;
use App\Services\Audit;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class AccountAdministration
{
    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function update(User $actor, User $user, array $data): void
    {
        abort_if($actor->id === $user->id, 403);
        DB::transaction(function () use ($actor, $user, $data) {
            DB::select('SELECT pg_advisory_xact_lock(1886301)');
            Gate::authorize('manage-accounts');
            $user = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            abort_if(Gate::denies('manage-platform') && $user->protectedAdminMemberships()->exists(), 403);
            $user->forceFill(['status' => $data['status'], 'remember_token' => null])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            $this->audit->record($actor, 'account.status_changed', $user, null, ['status' => $data['status'], 'reason' => $data['reason']]);
        });
    }
}
