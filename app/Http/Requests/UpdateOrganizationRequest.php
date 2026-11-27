<?php

namespace App\Http\Requests;

use App\Enums\VerificationStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('manage-platform');
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'], 'type' => ['prohibited'], 'region_id' => ['prohibited'], 'province_id' => ['prohibited'], 'lgu_id' => ['prohibited'],
            'verification_status' => ['required', Rule::enum(VerificationStatus::class)], 'is_active' => ['required', 'boolean'],
        ];
    }
}
