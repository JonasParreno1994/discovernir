<?php

namespace App\Services;

use App\Enums\OrganizationType;
use App\Models\AccommodationHistoryBatch;
use App\Models\Organization;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class AccommodationHistory
{
    public const HEADERS = [
        'occupancy' => ['month', 'occupied_room_nights', 'available_room_nights', 'report_available_on', 'historical_verified_on', 'source_reference'],
        'inventory' => ['room_type', 'room_count', 'max_guests_per_room', 'effective_from', 'effective_to', 'report_available_on', 'historical_verified_on', 'source_reference'],
    ];

    public function __construct(private Audit $audit) {}

    public function submit(User $actor, Organization $office, Organization $establishment, string $kind, UploadedFile $file): AccommodationHistoryBatch
    {
        $rows = $this->read($kind, $file);

        return DB::transaction(function () use ($actor, $office, $establishment, $kind, $rows) {
            Organization::query()->whereKey($establishment->id)->where('lgu_id', $office->lgu_id)
                ->where('type', OrganizationType::Enterprise)->lockForUpdate()->firstOrFail();
            $existing = DB::table('accommodation_history_records as records')
                ->join('accommodation_history_batches as batches', 'batches.id', '=', 'records.batch_id')
                ->where('batches.establishment_id', $establishment->id)->where('batches.kind', $kind)
                ->whereIn('batches.status', ['submitted', 'verified'])
                ->get(['room_type', 'period_start', 'period_end'])->groupBy(fn ($record) => mb_strtolower($record->room_type ?? ''));

            foreach ($rows as $offset => $row) {
                $key = mb_strtolower($row['room_type'] ?? '');
                $periods = $existing->get($key, collect());
                if ($periods->contains(fn ($period) => $period->period_start <= $row['period_end'] && $period->period_end >= $row['period_start'])) {
                    $this->invalid('Row '.($offset + 2).' overlaps a period already in this file or submitted or verified for this establishment.');
                }
                $periods->push((object) $row);
                $existing->put($key, $periods);
            }

            $batch = AccommodationHistoryBatch::create([
                'organization_id' => $office->id, 'establishment_id' => $establishment->id,
                'kind' => $kind, 'status' => 'submitted', 'submitted_by' => $actor->id,
            ]);
            foreach (array_chunk($rows, 100) as $chunk) {
                DB::table('accommodation_history_records')->insert(array_map(fn ($row) => ['batch_id' => $batch->id, ...$row], $chunk));
            }
            $this->audit->record($actor, 'accommodation_history.submitted', $batch, $office->id, ['rows' => count($rows)]);

            return $batch;
        });
    }

    /** @return non-empty-list<array<string, mixed>> */
    private function read(string $kind, UploadedFile $file): array
    {
        $stream = fopen($file->getPathname(), 'rb');
        if ($stream === false) {
            $this->invalid('The CSV could not be read.');
        }

        try {
            $headers = fgetcsv($stream, escape: '');
            if (is_array($headers)) {
                $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', $headers[0] ?? '');
            }
            if ($headers !== self::HEADERS[$kind]) {
                $this->invalid('Use the selected record type’s CSV template and keep its columns in order.');
            }

            $rows = [];
            while (($values = fgetcsv($stream, escape: '')) !== false) {
                if (count($rows) >= 500) {
                    $this->invalid('Upload at most 500 rows per file.');
                }
                $line = count($rows) + 2;
                if (count($values) !== count($headers)) {
                    $this->invalid("Row {$line} has the wrong number of columns.");
                }
                foreach ($values as $value) {
                    if (! mb_check_encoding($value ?? '', 'UTF-8') || preg_match('/[\x00-\x1F]|^\s*[=+@-]/', $value ?? '')) {
                        $this->invalid("Row {$line} must use UTF-8 text without formulas or control characters.");
                    }
                }
                $data = array_combine($headers, array_map(fn ($value) => trim($value ?? ''), $values));
                $data['historical_verified_on'] = $data['historical_verified_on'] ?: null;
                $rows[] = $this->normalize($kind, $data, $line);
            }

            if ($rows === []) {
                $this->invalid('Include at least one record.');
            }

            return $rows;
        } finally {
            fclose($stream);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalize(string $kind, array $data, int $line): array
    {
        $today = CarbonImmutable::today('Asia/Manila')->toDateString();
        $date = ['required', 'date_format:Y-m-d', 'after_or_equal:1900-01-01'];
        $validator = Validator::make($data, [
            'report_available_on' => [...$date, 'before_or_equal:'.$today],
            'historical_verified_on' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:report_available_on', 'before_or_equal:'.$today],
            'source_reference' => ['required', 'string', 'max:200'],
            ...($kind === 'occupancy' ? [
                'month' => ['required', 'date_format:Y-m'],
                'occupied_room_nights' => ['required', 'integer', 'between:0,100000000', 'lte:available_room_nights'],
                'available_room_nights' => ['required', 'integer', 'between:0,100000000'],
            ] : [
                'room_type' => ['required', 'string', 'max:100'],
                'room_count' => ['required', 'integer', 'between:0,100000'],
                'max_guests_per_room' => ['required', 'integer', 'between:1,1000'],
                'effective_from' => [...$date, 'before_or_equal:9999-12-31'],
                'effective_to' => [...$date, 'after_or_equal:effective_from', 'before_or_equal:9999-12-31'],
            ]),
        ]);
        if ($validator->fails()) {
            $this->invalid("Row {$line}. ".implode(' ', $validator->errors()->all()));
        }

        if ($kind === 'occupancy') {
            $month = CarbonImmutable::createFromFormat('!Y-m', $data['month']);
            $data['period_start'] = $month->toDateString();
            $data['period_end'] = $month->endOfMonth()->toDateString();
            if ($month->year < 1900 || $data['report_available_on'] < $data['period_end']) {
                $this->invalid("Row {$line} requires a reporting month from 1900 onward and an availability date on or after month end.");
            }
            unset($data['month']);
        } else {
            $data['period_start'] = $data['effective_from'];
            $data['period_end'] = $data['effective_to'];
            unset($data['effective_from'], $data['effective_to']);
        }

        return $data;
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['file' => $message]);
    }
}
