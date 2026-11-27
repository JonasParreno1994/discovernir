<?php

namespace App\Services;

use App\Models\Organization;
use App\Models\ReportingGrant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ArrivalGrants
{
    public function __construct(private ArrivalAccess $access, private Audit $audit) {}

    /**
     * @param array<string,mixed> $data */
    public function create(User $actor, array $data): void
    {
        unset($data['independent_authority_confirmed']);
        Gate::forUser($actor)->authorize('create', ReportingGrant::class);
        DB::transaction(function () use ($actor, $data) {
            $organization = Organization::query()->lockForUpdate()->findOrFail($this->access->organization()->id);
            $grantee = Organization::query()->whereKey($data['grantee_id'])->first();
            if (! $grantee || ! $this->access->permittedGrantee($grantee)) {
                throw ValidationException::withMessages(['grantee_id' => 'Select a verified reporting organization in this geographic scope.']);
            }
            if (ReportingGrant::query()->where('organization_id', $organization->id)->where('grantee_id', $grantee->id)->whereNull('revoked_at')->exists()) {
                throw ValidationException::withMessages(['grantee_id' => 'Revoke the existing grant before replacing it.']);
            }
            $grant = ReportingGrant::query()->create([...$data, 'organization_id' => $organization->id, 'lgu_id' => $organization->lgu_id, 'created_by' => $actor->id]);
            $this->audit->record($actor, 'arrivals.sharing_granted', $grant, $organization->id, ['grantee_id' => $grantee->id]);
        });
    }

    public function revoke(User $actor, ReportingGrant $grant, string $reason): void
    {
        DB::transaction(function () use ($actor, $grant, $reason) {
            $grant = ReportingGrant::query()->lockForUpdate()->findOrFail($grant->id);
            Gate::forUser($actor)->authorize('revoke', $grant);
            if ($grant->revoked_at !== null) {
                return;
            }
            $grant->update(['revoked_at' => now()]);
            $this->audit->record($actor, 'arrivals.sharing_revoked', $grant, $grant->organization_id, ['reason' => $reason]);
        });
    }
}
