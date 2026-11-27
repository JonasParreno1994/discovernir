<?php

namespace App\Http\Requests;

use App\Services\OrganizationContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ProvisionProvincialOfficeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('provision-provincial-offices');
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('officer_email'))) {
            $this->merge(['officer_email' => strtolower(trim($this->input('officer_email')))]);
        }
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        $regionId = app(OrganizationContext::class)->membership()?->organization->region_id;

        return [
            'province_id' => ['required', 'integer', Rule::exists('provinces', 'id')->where(fn ($query) => $query->where('region_id', $regionId ?? 0))],
            'officer_email' => ['required', 'email', 'max:255'],
            'organization_id' => ['prohibited'],
            'role' => ['prohibited'],
            'status' => ['prohibited'],
            'verification_status' => ['prohibited'],
            'is_active' => ['prohibited'],
            'password' => ['prohibited'],
        ];
    }
}
