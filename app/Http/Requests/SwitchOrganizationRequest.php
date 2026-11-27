<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SwitchOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['membership_id' => ['required', 'integer', Rule::exists('organization_memberships', 'id')->where('user_id', $this->user()?->id)->where('status', 'approved')]];
    }
}
