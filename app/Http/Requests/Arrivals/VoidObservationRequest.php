<?php

namespace App\Http\Requests\Arrivals;

use App\Models\ArrivalObservation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class VoidObservationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('observation') instanceof ArrivalObservation && Gate::allows('void', $this->route('observation'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['lock_version' => ['required', 'integer', 'min:1'], 'reason' => ['required', 'string', 'min:10', 'max:2000']];
    }
}
