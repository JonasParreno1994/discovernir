<?php

namespace App\Http\Requests;

use App\Enums\CatalogKind;
use App\Services\LguApplications;
use App\Services\TouristRecommendations;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SaveTouristPreferencesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->touristProfile()->exists();
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $province = $this->input('province_id');
        $province = is_scalar($province) && ctype_digit((string) $province) ? (int) $province : 0;

        return [
            'budget' => ['nullable', 'numeric', 'decimal:0,2', 'between:0,99999999.99'],
            'stay_nights' => ['nullable', 'integer', 'min:0'],
            'activities' => ['present', 'array', 'list', 'max:20'],
            'activities.*' => ['required', 'distinct', Rule::in(array_keys(TouristRecommendations::ACTIVITIES))],
            'categories' => ['present', 'array', 'list', 'max:30'],
            'categories.*' => ['required', 'integer', 'distinct', Rule::exists('catalog_categories', 'id')->where('kind', CatalogKind::Attraction->value)->where('is_active', true)],
            'province_id' => ['bail', 'nullable', 'required_with:lgu_id', 'integer', Rule::exists('provinces', 'id')->where(fn ($query) => $query
                ->whereIn('region_id', DB::table('regions')->where('psgc_code', LguApplications::REGION_CODE)->select('id')))],
            'lgu_id' => ['bail', 'nullable', 'integer', Rule::exists('lgus', 'id')->where('province_id', $province)],
        ];
    }
}
