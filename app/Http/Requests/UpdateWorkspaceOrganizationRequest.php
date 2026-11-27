<?php

namespace App\Http\Requests;

use App\Models\Organization;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class UpdateWorkspaceOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $organization = $this->route('organization');

        return $organization instanceof Organization && Gate::allows('update', $organization);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [
            'contact_email' => ['nullable', 'email', 'max:255'], 'contact_phone' => ['nullable', 'string', 'max:50'], 'description' => ['nullable', 'string', 'max:2000'],
            'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'region_id' => ['prohibited'], 'province_id' => ['prohibited'], 'type' => ['prohibited'], 'role' => ['prohibited'], 'verification_status' => ['prohibited'], 'is_active' => ['prohibited'], 'name' => ['prohibited'],
        ];
    }
}
