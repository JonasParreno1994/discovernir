<?php

namespace App\Concerns;

use App\Enums\CatalogKind;
use App\Enums\LocationAccuracy;
use App\Enums\OperatingStatus;
use App\Services\OrganizationContext;
use App\Services\TouristRecommendations;
use Illuminate\Validation\Rule;

trait CatalogValidationRules
{
    /** @return array<string,mixed> */
    protected function listingRules(CatalogKind $kind): array
    {
        $lguId = app(OrganizationContext::class)->membership()?->organization->lgu_id ?? 0;

        return [
            'title' => ['required', 'string', 'min:3', 'max:180', 'not_regex:/^\s*$/u'],
            'category_id' => ['required', 'integer', Rule::exists('catalog_categories', 'id')->where('kind', $kind->value)->where('is_active', true)],
            'description' => ['required', 'string', 'min:20', 'max:10000'],
            'activities' => [$kind === CatalogKind::Attraction ? 'sometimes' : 'prohibited', 'array', 'list', 'max:20'],
            'activities.*' => ['required', 'distinct', Rule::in(array_keys(TouristRecommendations::ACTIVITIES))],
            'barangay_id' => ['nullable', 'integer', Rule::exists('barangays', 'id')->where('lgu_id', $lguId)],
            'address' => ['required', 'string', 'max:500'],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90', 'decimal:0,7'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180', 'decimal:0,7'],
            'location_accuracy' => ['nullable', 'required_with:latitude', Rule::enum(LocationAccuracy::class)],
            'operating_status' => ['required', Rule::enum(OperatingStatus::class)],
            'closure_reason' => ['nullable', 'required_if:operating_status,temporarily_closed,permanently_closed', 'string', 'max:1000'],
            'accessibility' => ['nullable', 'string', 'max:2000'],
            'facilities' => ['present', 'array', 'max:30'], 'facilities.*' => ['required', 'string', 'max:120', 'distinct'],
            'services' => ['present', 'array', 'max:30'], 'services.*' => ['required', 'string', 'max:160', 'distinct'],
            'hours' => ['present', 'array', 'max:7'], 'hours.*' => ['array:day,opens,closes'],
            'hours.*.day' => ['required', 'integer', 'between:0,6', 'distinct'],
            'hours.*.opens' => ['required', 'date_format:H:i'], 'hours.*.closes' => ['required', 'date_format:H:i', 'after:hours.*.opens'],
            'rates' => ['present', 'array', 'max:20'], 'rates.*' => ['array:label,amount,currency,effective_from,effective_until'],
            'rates.*.label' => ['required', 'string', 'max:120'], 'rates.*.amount' => ['required', 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'rates.*.currency' => ['required', Rule::in(['PHP'])], 'rates.*.effective_from' => ['required', 'date_format:Y-m-d'],
            'rates.*.effective_until' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:rates.*.effective_from'],
            'contact_email' => ['nullable', 'email', 'max:255'], 'contact_phone' => ['nullable', 'string', 'max:50'],
            'website' => ['nullable', 'url:http,https', 'max:2048'],
            'source_name' => ['required', 'string', 'max:240'], 'source_url' => ['nullable', 'url:http,https', 'max:2048'],
            'source_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'registration_reference' => [$kind === CatalogKind::Enterprise ? 'required' : 'prohibited', 'string', 'max:1000'],
            'room_count' => [$kind === CatalogKind::Enterprise ? 'nullable' : 'prohibited', 'integer', 'min:0', 'max:1000000'],
            'guest_capacity' => [$kind === CatalogKind::Enterprise ? 'nullable' : 'prohibited', 'integer', 'min:0', 'max:1000000'],
            'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'kind' => ['prohibited'], 'slug' => ['prohibited'],
            'published_revision_id' => ['prohibited'], 'status' => ['prohibited'], 'reviewed_by' => ['prohibited'], 'media_ids' => ['prohibited'],
        ];
    }
}
