<?php

namespace App\Http\Requests;

use App\Enums\AccountStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateAccountStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('manage-platform');
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['status' => ['required', Rule::enum(AccountStatus::class)], 'reason' => ['required', Rule::in(config('nir.account_status_reasons'))]];
    }
}
