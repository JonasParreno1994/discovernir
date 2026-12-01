<?php

namespace App\Http\Requests\Arrivals;

use App\Models\ArrivalObservation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ReviewObservationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('observation') instanceof ArrivalObservation && Gate::allows('review', $this->route('observation'));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['lock_version' => ['required', 'integer', 'min:1'], ...self::decisionRules()];
    }

    /** @return array<string,mixed> */
    public static function decisionRules(): array
    {
        return ['reason' => ['required', 'string', 'min:10', 'max:2000'], 'decision' => ['required', Rule::in(['approve', 'reject'])], 'verification_confirmed' => ['accepted_if:decision,approve']];
    }
}
