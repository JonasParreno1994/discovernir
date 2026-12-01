<?php

namespace App\Http\Requests\Catalog;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class PublicCatalogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['search' => ['nullable', 'string', 'max:100'], 'lgu_id' => ['nullable', 'integer', 'min:1'],
            'province_id' => ['nullable', 'integer', 'min:1'], 'region_id' => ['nullable', 'integer', 'min:1'],
            'category' => ['nullable', 'string', 'max:140', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/'],
            'categories' => ['sometimes', 'array', 'list', 'max:50'],
            'categories.*' => ['required', 'string', 'max:140', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/'],
            'featured' => ['sometimes', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'], 'per_page' => ['nullable', 'integer', 'between:1,50'],
            'bbox' => ['nullable', 'string', 'max:150', 'regex:/^-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/']];
    }

    /** @return array<callable> */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->has('bbox') || ! $this->filled('bbox')) {
                return;
            }
            [$west, $south, $east, $north] = array_map('floatval', explode(',', $this->string('bbox')->toString()));
            if ($west < -180 || $east > 180 || $south < -90 || $north > 90 || $west >= $east || $south >= $north) {
                $validator->errors()->add('bbox', 'Use west,south,east,north within longitude/latitude bounds, with west < east and south < north.');
            }
        }];
    }
}
