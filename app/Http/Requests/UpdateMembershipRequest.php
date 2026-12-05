<?php

namespace App\Http\Requests;

use App\Enums\MembershipStatus;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Services\MembershipPermissions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateMembershipRequest extends FormRequest
{
    public function authorize(): bool
    {
        $membership = $this->route('membership');

        return $membership instanceof OrganizationMembership && Gate::forUser($this->user())->allows('update', $membership);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        $organization = $this->route('organization');
        if ($this->routeIs('mobile.enterprise.memberships.update') && ($membership = $this->route('membership')) instanceof OrganizationMembership) {
            $organization = $membership->organization;
        }
        $roles = $organization instanceof Organization ? app(MembershipPermissions::class)->roles($organization) : [];

        return ['role' => ['required', Rule::in(array_map(fn ($role) => $role->value, $roles))], 'status' => ['required', Rule::enum(MembershipStatus::class)], 'user_id' => ['prohibited'], 'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited']];
    }
}
