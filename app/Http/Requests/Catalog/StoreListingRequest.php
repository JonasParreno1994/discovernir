<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use App\Enums\CatalogKind;
use App\Models\CatalogListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class StoreListingRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        $kind = CatalogKind::tryFrom((string) $this->route('kind'));

        return $kind !== null && Gate::allows('create', [CatalogListing::class, $kind]);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return $this->listingRules(CatalogKind::from((string) $this->route('kind')));
    }
}
