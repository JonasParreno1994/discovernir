<?php

namespace App\Http\Requests\Arrivals;

use App\Models\ReportingGrant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class RevokeGrantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('grant') instanceof ReportingGrant && Gate::allows('revoke', $this->route('grant'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:10', 'max:2000']];
    }
}
