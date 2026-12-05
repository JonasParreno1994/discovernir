<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class SubmitListingRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        return $this->routedListing() !== null
            && Gate::forUser($this->user())->allows($this->boolean('publish_now') ? 'publish' : 'update', $this->routedListing());
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['revision_id' => ['required', 'integer'], 'lock_version' => ['required', 'integer', 'min:1'],
            'publication_consent' => ['required', 'accepted'], 'publish_now' => ['sometimes', 'boolean']];
    }
}
