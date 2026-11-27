<?php

namespace App\Http\Requests;

use App\Models\Organization;
use App\Models\OrganizationMembership;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class RevokeInvitationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $org = $this->route('organization');

        return $org instanceof Organization && Gate::allows('manage', [OrganizationMembership::class, $org]);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [];
    }
}
