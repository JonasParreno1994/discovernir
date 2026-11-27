<?php

namespace App\Http\Requests\Arrivals;

use App\Models\DataSource;
use App\Services\ArrivalSources;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreSourceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', DataSource::class);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['agency' => ['required', 'string', 'max:200'], 'source_type' => ['required', Rule::in(ArrivalSources::TYPES)],
            'document_ref' => ['required', 'string', 'max:240'], 'collected_at' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Manila')->toDateString()],
            'authority_status' => ['required', Rule::in(ArrivalSources::AUTHORITIES)],
            'methodology' => ['required', 'string', 'min:10', 'max:2000'], 'coverage' => ['required', 'string', 'min:10', 'max:2000'],
            'deduplication_method' => ['nullable', 'string', 'min:10', 'max:2000'], 'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'status' => ['prohibited'], 'created_by' => ['prohibited']];
    }
}
