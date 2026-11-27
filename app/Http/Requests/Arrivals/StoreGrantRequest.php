<?php

namespace App\Http\Requests\Arrivals;

use App\Models\ReportingGrant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class StoreGrantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', ReportingGrant::class);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['grantee_id' => ['required', 'integer'], 'authority_reference' => ['required', 'string', 'min:10', 'max:2000'], 'expires_at' => ['required', 'date_format:Y-m-d', 'after:today', 'before_or_equal:'.now()->addYear()->toDateString()], 'independent_authority_confirmed' => ['accepted'], 'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'status' => ['prohibited'], 'created_by' => ['prohibited']];
    }
}
