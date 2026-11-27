<?php

namespace App\Http\Requests\Arrivals;

use App\Models\ArrivalObservation;
use App\Services\ArrivalValidation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class StoreObservationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('create', ArrivalObservation::class);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [...app(ArrivalValidation::class)->rules(), 'organization_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'status' => ['prohibited'], 'created_by' => ['prohibited']];
    }
}
