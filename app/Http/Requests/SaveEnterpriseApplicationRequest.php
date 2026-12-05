<?php

namespace App\Http\Requests;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Enums\CatalogKind;
use App\Models\EnterpriseApplication;
use App\Services\LguApplications;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveEnterpriseApplicationRequest extends FormRequest
{
    use PasswordValidationRules, ProfileValidationRules;

    protected function prepareForValidation(): void
    {
        if ($this->registersAccount() && is_string($this->input('email'))) {
            $this->merge(['email' => strtolower($this->input('email'))]);
        }
    }

    public function authorize(): bool
    {
        $application = $this->route('application');

        return ! $application || Gate::forUser($this->user())->allows('update', $application);
    }

    private function registersAccount(): bool
    {
        return $this->routeIs('enterprise.register', 'mobile.enterprise.register');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var EnterpriseApplication|null $application */
        $application = $this->route('application');
        $geography = app(LguApplications::class)->rules($this->input('province_id'));
        $lguId = $application->lgu_id ?? $this->integer('lgu_id');
        $existingPermit = $application?->permit_path !== null;

        $credentials = $this->registersAccount() ? [
            'email' => $this->emailRules(),
            'password' => $this->passwordRules(),
        ] : [
            'email' => ['prohibited'],
            'password' => ['prohibited'],
        ];

        return [
            ...$credentials,
            'province_id' => $application ? ['prohibited'] : $geography['province_id'],
            'lgu_id' => $application ? ['prohibited'] : $geography['lgu_id'],
            'version' => $application ? ['required', 'integer', 'min:1'] : ['prohibited'],
            'barangay_id' => ['required', 'integer', Rule::exists('barangays', 'id')->where('lgu_id', $lguId)],
            'category_id' => ['required', 'integer', Rule::exists('catalog_categories', 'id')->where('kind', CatalogKind::Enterprise->value)
                ->where(fn ($query) => $query->where('is_active', true)->when($application, fn ($query) => $query->orWhere('id', $application->category_id)))],
            'legal_name' => ['required', 'string', 'max:180'],
            'trade_name' => ['required', 'string', 'max:180'],
            'establishment_type' => ['required', 'string', 'max:120'],
            'address' => ['required', 'string', 'max:500'],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90', 'decimal:0,7'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180', 'decimal:0,7'],
            'business_email' => ['required_without:business_phone', 'nullable', 'email', 'max:255'],
            'business_phone' => ['required_without:business_email', 'nullable', 'string', 'max:50'],
            'representative_name' => ['required', 'string', 'max:180'],
            'representative_position' => ['required', 'string', 'max:120'],
            'representative_phone' => ['required', 'string', 'max:50'],
            'authorized' => ['accepted'],
            'permit_number' => ['required', 'string', 'max:120'],
            'permit_expires_on' => ['required', 'date_format:Y-m-d'],
            'permit_document' => [$existingPermit ? 'nullable' : 'required', 'file', 'mimes:pdf,jpg,jpeg,png', 'extensions:pdf,jpg,jpeg,png', 'max:5120'],
            'authorization_document' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'extensions:pdf,jpg,jpeg,png', 'max:5120'],
            'accreditation_number' => ['nullable', 'required_with:accreditation_expires_on', 'string', 'max:120'],
            'accreditation_expires_on' => ['nullable', 'date_format:Y-m-d'],
        ];
    }

    /** @return list<callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator) {
            $permit = $this->file('permit_document');
            $authorization = $this->file('authorization_document');
            if ($permit instanceof UploadedFile && $authorization instanceof UploadedFile && ! $validator->errors()->hasAny(['permit_document', 'authorization_document'])
                && $permit->getSize() + $authorization->getSize() > 7 * 1024 * 1024) {
                $validator->errors()->add('authorization_document', 'The two files must total 7 MB or less.');
            }
        }];
    }
}
