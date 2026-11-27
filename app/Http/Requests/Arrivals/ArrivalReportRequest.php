<?php

namespace App\Http\Requests\Arrivals;

use App\Services\ArrivalAccess;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ArrivalReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->routeIs('arrival-reports.aggregate') ? app(ArrivalAccess::class)->canAggregate() : app(ArrivalAccess::class)->canEnter();
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['start' => $this->input('start', now()->subYear()->startOfMonth()->toDateString()), 'end' => $this->input('end', now()->subMonth()->endOfMonth()->toDateString())]);
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return ['start' => ['required', 'date_format:Y-m-d'], 'end' => ['required', 'date_format:Y-m-d', 'after_or_equal:start', 'before:'.now('Asia/Manila')->toDateString()]];
    }

    /** @return list<\Closure> */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isEmpty() && CarbonImmutable::parse($this->string('start')->toString())->addYears(5)->lt($this->string('end')->toString())) {
                $validator->errors()->add('end', 'Select a range of five years or less.');
            }
        }];
    }
}
