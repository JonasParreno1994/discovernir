<?php

namespace App\Http\Requests;

use App\Concerns\ProfileValidationRules;
use App\Concerns\TouristCompanionRules;
use Illuminate\Foundation\Http\FormRequest;

class StartTouristTripRequest extends FormRequest
{
    use ProfileValidationRules, TouristCompanionRules;

    public function authorize(): bool
    {
        return $this->user()->touristProfile()->exists();
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'travel_start_date' => ['bail', 'required', 'date_format:Y-m-d', 'after_or_equal:1900-01-01'],
            'travel_end_date' => ['bail', 'required', 'date_format:Y-m-d', 'after_or_equal:travel_start_date'],
            ...$this->companionRules(),
        ];
    }
}
