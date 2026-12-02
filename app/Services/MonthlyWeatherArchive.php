<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use stdClass;

class MonthlyWeatherArchive
{
    public const HEADER = ['kind', 'source', 'reference', 'period_start', 'period_end', 'issued_at', 'available_at', 'revision_at', 'rainfall_mm', 'mean_temperature_c'];

    public function import(string $path, int $lguId, int $userId): int
    {
        $stream = fopen($path, 'rb');
        if ($stream === false) {
            throw ValidationException::withMessages(['weather_file' => 'The CSV could not be opened.']);
        }

        try {
            $header = fgetcsv($stream, escape: '');
            if ($header === false || array_map(fn ($field) => trim((string) $field, "\xEF\xBB\xBF \t"), $header) !== self::HEADER) {
                throw ValidationException::withMessages(['weather_file' => 'Use the weather archive CSV template.']);
            }

            return DB::transaction(function () use ($stream, $lguId, $userId): int {
                fseek($stream, 0);
                fgetcsv($stream, escape: '');
                $imported = 0;
                $records = 0;
                $line = 1;
                $now = CarbonImmutable::now('UTC');
                while (($fields = fgetcsv($stream, escape: '')) !== false) {
                    $line++;
                    if ($fields === [null]) {
                        continue;
                    }
                    $records++;
                    try {
                        if ($line > 5001 || count($fields) !== count(self::HEADER)) {
                            throw new InvalidArgumentException('Expected ten columns and at most 5,000 rows.');
                        }
                        $row = $this->record(array_combine(self::HEADER, array_map(fn ($field) => trim((string) $field), $fields)), $now);
                        $identity = [$lguId, $row['kind'], $row['source'], $row['month'], $row['issued_at'], $row['revision_at']];
                        $fingerprint = hash('sha256', json_encode($identity, JSON_THROW_ON_ERROR));
                        $content = hash('sha256', json_encode($row, JSON_THROW_ON_ERROR));
                        $stored = DB::table('monthly_weather_records')->insertOrIgnore($row + [
                            'lgu_id' => $lguId, 'imported_by' => $userId, 'fingerprint' => $fingerprint,
                            'content_hash' => $content, 'created_at' => $now,
                        ]);
                        if ($stored === 0 && DB::table('monthly_weather_records')->where('fingerprint', $fingerprint)->value('content_hash') !== $content) {
                            throw new InvalidArgumentException('This version already exists with different contents. Supply the source revision timestamp.');
                        }
                        $imported += $stored;
                    } catch (InvalidArgumentException $error) {
                        throw ValidationException::withMessages(['weather_file' => "CSV row {$line}. {$error->getMessage()}"]);
                    }
                }
                if ($records === 0) {
                    throw ValidationException::withMessages(['weather_file' => 'Add at least one weather record.']);
                }

                return $imported;
            }, attempts: 3);
        } finally {
            fclose($stream);
        }
    }

    /** @param array<string, string> $fields
     * @return array{kind: string, source: string, reference: string, month: string, issued_at: string, available_at: string, revision_at: string|null, rainfall_mm: float, mean_temperature_c: float}
     */
    private function record(array $fields, CarbonImmutable $now): array
    {
        $start = $fields['period_start'];
        $month = preg_match('/^\d{4}-(0[1-9]|1[0-2])-01$/D', $start) && (int) substr($start, 0, 4) >= 1900
            ? CarbonImmutable::parse($start, 'Asia/Manila') : null;
        if ($month === null || $fields['period_end'] !== $month->endOfMonth()->toDateString()) {
            throw new InvalidArgumentException('Coverage must start on the first day and end on the last day of the same Philippine calendar month.');
        }
        $kind = $fields['kind'];
        if (! in_array($kind, ['observation', 'forecast'], true) || $fields['source'] === '' || mb_strlen($fields['source']) > 100
            || $fields['reference'] === '' || mb_strlen($fields['reference']) > 255
            || ! mb_check_encoding($fields, 'UTF-8') || str_contains(implode('', $fields), "\0")) {
            throw new InvalidArgumentException('Provide a valid record kind, source and archive reference in UTF-8.');
        }

        $issued = $this->timestamp($fields['issued_at']);
        $available = $this->timestamp($fields['available_at']);
        $revision = $fields['revision_at'] === '' ? null : $this->timestamp($fields['revision_at']);
        if ($available->lessThan($revision ?? $issued) || $available->greaterThan($now)
            || ($revision !== null && $revision->lessThanOrEqualTo($issued))
            || ($kind === 'observation' && $issued->lessThan($month->addMonth()))
            || ($kind === 'forecast' && $issued->greaterThan($month))) {
            throw new InvalidArgumentException('Check the issue, revision and availability timestamps against the covered month.');
        }

        return [
            'kind' => $kind, 'source' => $fields['source'], 'reference' => $fields['reference'],
            'month' => $start, 'issued_at' => $issued->toIso8601String(), 'available_at' => $available->toIso8601String(),
            'revision_at' => $revision?->toIso8601String(),
            'rainfall_mm' => $this->measurement($fields['rainfall_mm'], 0, 50000),
            'mean_temperature_c' => $this->measurement($fields['mean_temperature_c'], -90, 65),
        ];
    }

    private function timestamp(string $input): CarbonImmutable
    {
        if (! preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/D', $input)) {
            throw new InvalidArgumentException('Use ISO 8601 timestamps with seconds and an explicit timezone.');
        }
        $normalized = str_ends_with($input, 'Z') ? substr($input, 0, -1).'+00:00' : $input;
        try {
            $date = CarbonImmutable::createFromFormat('!Y-m-d\TH:i:sP', $normalized);
        } catch (InvalidArgumentException) {
            throw new InvalidArgumentException('Invalid timestamp.');
        }
        if ($date === null || $date->format('Y-m-d\TH:i:sP') !== $normalized) {
            throw new InvalidArgumentException('Invalid timestamp.');
        }

        return $date->utc();
    }

    private function measurement(string $input, int $min, int $max): float
    {
        if (! preg_match('/^-?\d+(?:\.\d{1,3})?$/D', $input) || (float) $input < $min || (float) $input > $max) {
            throw new InvalidArgumentException('Provide both weather measurements in range, with up to three decimal places.');
        }

        return (float) $input;
    }

    /** @return Collection<string, Collection<int, stdClass>> */
    public function history(int $lguId, CarbonImmutable $firstMonth, CarbonImmutable $lastMonth): Collection
    {
        return DB::table('monthly_weather_records')->where('lgu_id', $lguId)
            ->whereBetween('month', [$firstMonth->toDateString(), $lastMonth->toDateString()])
            ->orderBy('source')->orderByDesc('issued_at')->orderByRaw('revision_at DESC NULLS LAST')->orderByDesc('id')
            ->get()->groupBy('month');
    }

    /**
     * @param  Collection<string, Collection<int, stdClass>>  $history
     * @return array<string, array{values: list<float>, ids: list<int>}>
     */
    public function features(Collection $history, CarbonImmutable $cutoff): array
    {
        $latest = fn (string $kind, CarbonImmutable $month) => $history->get($month->toDateString(), collect())
            ->filter(fn ($row) => $row->kind === $kind && CarbonImmutable::parse($row->available_at)->lessThanOrEqualTo($cutoff))
            ->groupBy('source')->map(fn ($rows) => $rows->first());
        $observed = $latest('observation', $cutoff->subMonths(2));
        $forecasts = $latest('forecast', $cutoff);
        $result = [];
        foreach ($forecasts->intersectByKeys($observed) as $source => $forecast) {
            $observation = $observed[$source];
            $result[(string) $source] = [
                'values' => [(float) $observation->rainfall_mm, (float) $observation->mean_temperature_c,
                    (float) $forecast->rainfall_mm, (float) $forecast->mean_temperature_c],
                'ids' => [(int) $observation->id, (int) $forecast->id],
            ];
        }

        return $result;
    }
}
