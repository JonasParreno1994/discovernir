<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ReviewListingRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        return $this->routedListing() !== null && Gate::allows('review', $this->routedListing());
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['revision_id' => ['required', 'integer'], 'lock_version' => ['required', 'integer', 'min:1'], 'decision' => ['required', Rule::in(['approve', 'reject'])],
            'reason' => ['required', 'string', 'min:10', 'max:2000'], 'verification_confirmed' => ['accepted_if:decision,approve']];
    }
}
