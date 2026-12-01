<?php

namespace App\Http\Requests;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Concerns\TouristCompanionRules;
use App\Concerns\TouristOriginRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class RegisterTouristRequest extends FormRequest
{
    use PasswordValidationRules, ProfileValidationRules, TouristCompanionRules, TouristOriginRules;

    public const DOCUMENT_TYPES = [
        'passport' => 'Passport',
        'drivers_license' => 'Driver’s license',
        'national_id' => 'National ID',
        'other_government_id' => 'Other government-issued photo ID',
    ];

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => strtolower($this->input('email'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            ...$this->profileRules(),
            ...$this->originRules(),
            'password' => $this->passwordRules(),
            'birthdate' => $this->birthdateRules(),
            'contact_number' => $this->contactNumberRules(),
            ...$this->companionRules(),
            'documents' => ['required', 'array', 'list', 'size:2'],
            'documents.*' => ['required', 'array:type,file'],
            'documents.*.type' => ['required', Rule::in(array_keys(self::DOCUMENT_TYPES))],
            'documents.*.file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'extensions:pdf,jpg,jpeg,png', 'max:3072'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'documents.0.file' => 'first document',
            'documents.1.file' => 'second document',
            'documents.0.type' => 'first document type',
            'documents.1.type' => 'second document type',
            'companions.*.name' => 'companion name',
            'companions.*.birthdate' => 'companion birthdate',
            'companions.*.contact_number' => 'companion contact number',
        ];
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $first = hash_file('sha256', $this->file('documents.0.file')->getPathname());
            $second = hash_file('sha256', $this->file('documents.1.file')->getPathname());

            if ($first === false || $second === false) {
                $validator->errors()->add('documents', 'Please upload two readable files.');
            } elseif (hash_equals($first, $second)) {
                $validator->errors()->add('documents.1.file', 'Upload a different document for the second file.');
            }
        }];
    }
}
