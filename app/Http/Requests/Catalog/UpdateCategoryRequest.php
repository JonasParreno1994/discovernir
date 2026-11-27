<?php

namespace App\Http\Requests\Catalog;

use App\Models\CatalogCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class UpdateCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('category') instanceof CatalogCategory && Gate::allows('update', $this->route('category'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['name' => ['required', 'string', 'min:2', 'max:120'], 'is_active' => ['required', 'boolean'], 'kind' => ['prohibited'], 'slug' => ['prohibited']];
    }
}
