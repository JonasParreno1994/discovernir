<?php

namespace App\Http\Requests\Catalog;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $kind = $this->input('kind');
        $kind = is_string($kind) ? CatalogKind::tryFrom($kind) : null;

        return Gate::allows('create', [CatalogCategory::class, $kind ?? CatalogKind::Attraction]);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        $kind = $this->input('kind');

        return ['kind' => ['required', Rule::enum(CatalogKind::class)], 'name' => ['required', 'string', 'min:2', 'max:120'],
            'slug' => ['required', 'string', 'max:140', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('catalog_categories', 'slug')->where('kind', is_string($kind) ? $kind : '')],
            'is_active' => ['required', 'boolean']];
    }
}
