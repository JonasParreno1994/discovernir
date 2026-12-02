<?php

namespace App\Http\Requests;

use App\Concerns\TouristOriginRules;
use Illuminate\Foundation\Http\FormRequest;

class UpdateTouristOriginRequest extends FormRequest
{
    use TouristOriginRules;

    public function authorize(): bool
    {
        return $this->user()->touristProfile()->exists();
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->originRules();
    }
}
