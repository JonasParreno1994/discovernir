<?php

namespace App\Http\Requests;

use App\Enums\LguTourismEntryKind;
use App\Models\LguTourismEntry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveLguTourismEntryRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['required', Rule::enum(LguTourismEntryKind::class)],
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:4000'],
            'location' => ['nullable', 'string', 'max:200'],
            'is_public' => [Rule::prohibitedIf(fn () => Gate::denies('publish', LguTourismEntry::class)), 'boolean'],
            'start_date' => ['exclude_if:kind,product', 'required', 'date_format:Y-m-d', 'after_or_equal:1000-01-01', 'before_or_equal:9999-12-31'],
            'end_date' => ['exclude_if:kind,product', 'nullable', 'date_format:Y-m-d', 'after_or_equal:start_date', 'before_or_equal:9999-12-31'],
            'start_time' => ['exclude_if:kind,product', 'nullable', 'date_format:H:i'],
            'end_time' => ['exclude_if:kind,product', 'nullable', 'date_format:H:i'],
        ];
    }

    /** @return list<callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty() || $this->input('kind') === LguTourismEntryKind::Product->value) {
                return;
            }

            $startDate = $this->input('start_date');
            $endDate = $this->input('end_date') ?? $startDate;
            $startTime = $this->input('start_time');
            $endTime = $this->input('end_time');

            if ($startDate === $endDate && $startTime !== null && $endTime !== null && $endTime < $startTime) {
                $validator->errors()->add('end_time', 'The end time must be at or after the start time on the same day.');
            }
        }];
    }

    /** @return array<string, mixed> */
    public function entryData(): array
    {
        return array_replace([
            'description' => null, 'location' => null,
            'start_date' => null, 'end_date' => null, 'start_time' => null, 'end_time' => null,
        ], $this->validated());
    }
}
