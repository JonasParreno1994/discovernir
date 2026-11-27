<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreMediaRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        return $this->routedListing() !== null && Gate::allows('update', $this->routedListing());
    }

    /** @return array<string,mixed> */
    public static function photoRules(): array
    {
        return ['photo' => ['required', 'file', 'image', 'max:5120', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'extensions:jpg,jpeg,png,webp',
            Rule::dimensions()->minWidth(100)->minHeight(100)->maxWidth(5000)->maxHeight(5000)],
            'alt_text' => ['required', 'string', 'max:240'], 'credit' => ['required', 'string', 'max:240'],
            'license' => ['required', Rule::in(['owned', 'permission', 'CC0', 'CC-BY-4.0', 'CC-BY-SA-4.0'])],
            'source_url' => ['nullable', 'required_if:license,CC-BY-4.0,CC-BY-SA-4.0', 'url:http,https', 'max:2048'],
            'rights_confirmed' => ['required', 'accepted']];
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [...self::photoRules(), 'revision_id' => ['required', 'integer'], 'lock_version' => ['required', 'integer', 'min:1']];
    }
}
