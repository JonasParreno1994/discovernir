<?php

namespace App\Http\Requests;

use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('manage-platform');
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        $type = OrganizationType::tryFrom(is_string($this->input('type')) ? $this->input('type') : '');

        return [
            'name' => ['required', 'string', 'max:255'], 'type' => ['required', Rule::enum(OrganizationType::class)->except([OrganizationType::Platform])],
            'region_id' => [$type === OrganizationType::Region ? 'required' : 'prohibited', 'nullable', 'integer', 'exists:regions,id', ...($type === OrganizationType::Region ? [Rule::unique('organizations', 'region_id')->where('type', 'region')] : [])],
            'province_id' => [$type === OrganizationType::Province ? 'required' : 'prohibited', 'nullable', 'integer', 'exists:provinces,id', ...($type === OrganizationType::Province ? [Rule::unique('organizations', 'province_id')->where('type', 'province')] : [])],
            'lgu_id' => [in_array($type, [OrganizationType::Lgu, OrganizationType::Enterprise], true) ? 'required' : 'prohibited', 'nullable', 'integer', 'exists:lgus,id', ...($type === OrganizationType::Lgu ? [Rule::unique('organizations', 'lgu_id')->where('type', 'lgu')] : [])],
            'verification_status' => ['required', Rule::enum(VerificationStatus::class)], 'is_active' => ['required', 'boolean'],
            'contact_email' => ['nullable', 'email', 'max:255'], 'contact_phone' => ['nullable', 'string', 'max:50'], 'description' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
