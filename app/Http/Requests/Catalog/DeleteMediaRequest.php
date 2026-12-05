<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use App\Models\CatalogMedia;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class DeleteMediaRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        $media = $this->route('media');

        return $this->routedListing() !== null && $media instanceof CatalogMedia
            && $media->listing_id === $this->routedListing()->id && Gate::forUser($this->user())->allows('delete', $media);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['revision_id' => ['required', 'integer'], 'lock_version' => ['required', 'integer', 'min:1']];
    }
}
