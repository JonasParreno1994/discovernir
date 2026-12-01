<?php

namespace App\Actions;

use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\Organization;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class OrganizationAdministration
{
    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function save(User $actor, array $data, ?Organization $organization = null): Organization
    {
        return DB::transaction(function () use ($actor, $data, $organization) {
            Gate::authorize('manage-platform');
            $managedRegistration = false;
            if ($organization) {
                $organization = Organization::query()->lockForUpdate()->findOrFail($organization->id);
                if ($organization->type === OrganizationType::Platform) {
                    throw ValidationException::withMessages(['name' => 'The technical platform organization is managed by the bootstrap command.']);
                }
                $managedRegistration = $organization->enterpriseApplication()->exists();
                if ($managedRegistration && ($organization->verification_status->value !== $data['verification_status'] || $organization->is_active !== (bool) $data['is_active'])) {
                    throw ValidationException::withMessages(['verification_status' => 'This registration is managed by the assigned LGU Tourism office.']);
                }
            }
            $verified = $data['verification_status'] === VerificationStatus::Verified->value;
            if (! $managedRegistration) {
                $data['verified_by'] = $verified ? $actor->id : null;
                $data['verified_at'] = $verified ? now() : null;
            }
            $created = $organization === null;
            if ($organization) {
                $organization->update($data);
            } else {
                $organization = Organization::query()->create($data);
            }
            $this->audit->record($actor, $created ? 'organization.created' : 'organization.updated', $organization, $organization->id, ['verification_status' => $data['verification_status'], 'is_active' => $data['is_active']]);

            return $organization;
        });
    }

    /** @param array<string,mixed> $data */
    public function profile(User $actor, Organization $organization, array $data): void
    {
        DB::transaction(function () use ($actor, $organization, $data) {
            Gate::authorize('update', $organization);
            $organization->update($data);
            $this->audit->record($actor, 'organization.profile_updated', $organization, $organization->id);
        });
    }
}
