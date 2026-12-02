<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class DecideEnterpriseApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('decide', $this->route('application'));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'version' => ['required', 'integer', 'min:1'],
            'decision' => ['required', Rule::in(['request_corrections', 'verify', 'approve', 'reject', 'suspend', 'reinstate', 'cancel'])],
            'reason' => ['required', 'string', 'min:5', 'max:2000'],
            'location_checked' => ['required_if:decision,verify', 'accepted_if:decision,verify'],
            'permit_checked' => ['required_if:decision,verify', 'accepted_if:decision,verify'],
            'representative_checked' => ['required_if:decision,verify', 'accepted_if:decision,verify'],
            'directory_listing_id' => ['nullable', 'integer', 'min:1', 'prohibited_unless:decision,approve'],
            'directory_checked' => ['sometimes', 'boolean'],
        ];
    }
}
