<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class WithdrawListingRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        return $this->routedListing() !== null && Gate::forUser($this->user())->allows('withdraw', $this->routedListing());
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['published_revision_id' => ['required', 'integer'], 'reason' => ['required', 'string', 'min:10', 'max:2000']];
    }
}
