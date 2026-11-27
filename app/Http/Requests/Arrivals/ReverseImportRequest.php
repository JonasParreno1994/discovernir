<?php

namespace App\Http\Requests\Arrivals;

use App\Models\IngestionBatch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class ReverseImportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('batch') instanceof IngestionBatch && Gate::allows('reverse', $this->route('batch'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:10', 'max:2000']];
    }
}
