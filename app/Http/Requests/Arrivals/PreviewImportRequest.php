<?php

namespace App\Http\Requests\Arrivals;

use App\Models\IngestionBatch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class PreviewImportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', IngestionBatch::class);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['source_id' => ['required', 'integer'], 'file' => ['required', 'file', 'extensions:csv', 'mimetypes:text/plain,text/csv,application/csv,application/vnd.ms-excel', 'max:2048'], 'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'status' => ['prohibited'], 'created_by' => ['prohibited']];
    }
}
