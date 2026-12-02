<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RecordedArrivalRangeRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'start' => ['required_with:end', 'nullable', 'date_format:Y-m-d', 'after_or_equal:0001-01-01'],
            'end' => ['required_with:start', 'nullable', 'date_format:Y-m-d', 'after_or_equal:start'],
        ];
    }

    /** @return array{start: string, end: string} */
    public function range(): array
    {
        $today = today('Asia/Manila');

        return [
            'start' => $this->validated('start') ?? $today->copy()->startOfMonth()->toDateString(),
            'end' => $this->validated('end') ?? $today->toDateString(),
        ];
    }
}
