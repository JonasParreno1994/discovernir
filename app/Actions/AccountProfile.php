<?php

namespace App\Actions;

use App\Models\EnterpriseApplication;
use App\Models\LguApplication;
use App\Models\User;
use App\Services\Audit;
use App\Services\EnterpriseApplications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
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

    public function delete(User $user, ?User $administrator = null): void
    {
        DB::transaction(function () use ($user, $administrator) {
            DB::select('SELECT pg_advisory_xact_lock(1886301)');
            if ($administrator !== null) {
                Gate::authorize('manage-accounts');
                abort_if($administrator->is($user), 403);
            }
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            abort_if($user->protectedAdminMemberships()->exists(), 403);
            $paths = LguApplication::query()->where('user_id', $user->id)->whereNotNull('verification_id_path')->pluck('verification_id_path')->all();
            $applications = EnterpriseApplication::query()->where('user_id', $user->id)->lockForUpdate()->get();
            $enterprisePaths = $applications->flatMap(fn ($application) => [$application->permit_path, $application->authorization_path])->filter()->values()->all();
            foreach ($applications as $application) {
                $application->update(['permit_path' => null, 'authorization_path' => null, 'submission_email' => '',
                    'representative_name' => '', 'representative_position' => '', 'representative_phone' => '']);
            }
            DB::table('sessions')->where('user_id', $user->id)->delete();
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            $this->audit->record($administrator ?? $user, 'account.deleted', $user);
            $user->delete();
            DB::afterCommit(fn () => Storage::disk('lgu-verification')->delete($paths));
            DB::afterCommit(fn () => Storage::disk(EnterpriseApplications::DISK)->delete($enterprisePaths));
        }, attempts: 3);
    }
}
