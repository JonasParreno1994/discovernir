<?php

namespace App\Http\Requests;

use App\Services\OrganizationContext;
use Illuminate\Foundation\Http\FormRequest;

class SaveEnterprisePageRequest extends FormRequest
{
    public function authorize(OrganizationContext $context): bool
    {
        return $this->routeIs('display-settings.enterprise-pages.update')
            || $context->hasEnterpriseApplicationApproval();
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'version' => ['required', 'integer', 'min:0'],
            'heading' => ['nullable', 'string', 'max:120'],
            'tagline' => ['nullable', 'string', 'max:200'],
            'about' => ['nullable', 'string', 'max:3000'],
            'footer' => ['nullable', 'string', 'max:600'],
            'email' => ['nullable', 'string', 'email', 'max:254'],
            'phone' => ['nullable', 'string', 'regex:/^[+0-9][0-9 ().-]{2,39}$/'],
            'website' => ['nullable', 'string', 'url:http,https', 'max:500'],
            'show_gallery' => ['required', 'boolean'],
            ...self::serviceRules(),
        ];
    }

    /** @return array<string, list<string>> */
    public static function serviceRules(): array
    {
        return [
            'services' => ['present', 'array', 'list', 'max:20'],
            'services.*' => ['required', 'array:name,description,price'],
            'services.*.name' => ['required', 'string', 'max:120'],
            'services.*.description' => ['nullable', 'string', 'max:600'],
            'services.*.price' => ['nullable', 'numeric', 'decimal:0,2', 'between:0,99999999.99'],
        ];
    }

    public function attributes(): array
    {
        return [
            'services.*.name' => 'service name',
            'services.*.description' => 'service description',
            'services.*.price' => 'service rate',
        ];
    }
}
