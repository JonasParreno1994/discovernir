<?php

namespace App\Http\Requests\Arrivals;

use App\Models\IngestionBatch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class CommitImportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('batch') instanceof IngestionBatch && Gate::allows('commit', $this->route('batch'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['preview_hash' => ['required', 'string', 'size:64']];
    }
}
