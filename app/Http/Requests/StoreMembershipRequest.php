<?php

namespace App\Http\Requests;

use App\Enums\MembershipStatus;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Services\MembershipPermissions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreMembershipRequest extends FormRequest
{
    public function authorize(): bool
    {
        $organization = $this->route('organization');

        return $organization instanceof Organization && Gate::allows('manage', [OrganizationMembership::class, $organization]);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        $organization = $this->route('organization');
        $roles = $organization instanceof Organization ? app(MembershipPermissions::class)->roles($organization) : [];

        return ['role' => ['required', Rule::in(array_map(fn ($role) => $role->value, $roles))], 'status' => ['required', Rule::enum(MembershipStatus::class)], 'email' => ['required', 'email', 'exists:users,email']];
    }
}
