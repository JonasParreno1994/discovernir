<?php

namespace App\Http\Requests;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Services\LguApplications;
use Illuminate\Foundation\Http\FormRequest;

class RegisterLguRequest extends FormRequest
{
    use PasswordValidationRules, ProfileValidationRules;

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower($this->input('email'))]);
        }
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [
            ...$this->profileRules(),
            ...app(LguApplications::class)->rules($this->input('province_id')),
            'password' => $this->passwordRules(),
        ];
    }
}
