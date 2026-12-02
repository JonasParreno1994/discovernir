<?php

namespace App\Http\Requests\Catalog;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class SaveCapacityLimitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('access-capacity-planning');
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'visit_limit' => ['required', 'integer', 'between:1,2147483647'],
            'source_reference' => ['required', 'string', 'max:255'],
            'scope_confirmed' => ['accepted'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['scope_confirmed.accepted' => 'Confirm that the document covers the whole LGU and gives a visit limit for the selected month.'];
    }
}
