<?php

namespace App\Http\Requests\Arrivals;

use App\Models\ArrivalObservation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class CorrectObservationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('observation') instanceof ArrivalObservation && Gate::allows('correct', $this->route('observation'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['lock_version' => ['required', 'integer', 'min:1'], 'reason' => ['required', 'string', 'min:10', 'max:2000'], 'value' => ['required', 'integer', 'min:0', 'max:1000000000000'], 'source_id' => ['required', 'integer'], 'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'status' => ['prohibited'], 'created_by' => ['prohibited']];
    }
}
