<?php

namespace App\Services;

use App\Enums\ObservationStatus;
use App\Models\DataSource;
use App\Models\IngestionBatch;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ArrivalImports
{
    public const HEADERS = ['metric_code', 'metric_version', 'reporting_unit', 'listing_id', 'visitor_origin', 'period_start', 'period_end', 'grain', 'value'];

    public function __construct(private ArrivalAccess $access, private ArrivalValidation $validation, private ArrivalWriter $writer, private Audit $audit) {}

    public function preview(User $actor, int $sourceId, UploadedFile $file): IngestionBatch
    {
        Gate::forUser($actor)->authorize('create', IngestionBatch::class);
        $source = DataSource::query()->where('organization_id', $this->access->organization()->id)->findOrFail($sourceId);
        $hash = hash_file('sha256', $file->getPathname());

        return DB::transaction(function () use ($actor, $source, $file, $hash) {
            $this->writer->lockLgu((int) $this->access->organization()->lgu_id);
            $existing = IngestionBatch::query()->where('organization_id', $source->organization_id)->where('source_id', $source->id)->where('file_hash', $hash)->first();
            if ($existing) {
                return $existing;
            }
            $rows = $this->parse($file);
            $seen = [];
            foreach ($rows as $i => $row) {
                $errors = [];
                $flags = [];
                $data = [...$row, 'source_id' => $source->id];
                try {
                    $clean = $this->validation->validate($data, $this->access->organization());
                    $flags = $clean['quality_flags'];
                    foreach ($seen as $prior) {
                        if ($this->overlaps($prior, $data)) {
                            $errors['duplicate'] = ['Duplicate or overlapping rows in this file, including all-origin totals and subtotals.'];
                            break;
                        }
                    }
                    $seen[] = $data;
                } catch (ValidationException $e) {
                    $errors = $e->errors();
                }
                $rows[$i] = ['line' => $i + 2, 'data' => $row, 'errors' => $errors, 'quality_flags' => $flags];
            }
            $batch = IngestionBatch::query()->create(['organization_id' => $source->organization_id, 'source_id' => $source->id, 'file_hash' => $hash,
                'rows' => $rows, 'error_count' => count(array_filter($rows, fn ($row) => $row['errors'] !== [])), 'created_by' => $actor->id]);
            $this->audit->record($actor, 'arrivals.import_previewed', $batch, $batch->organization_id, ['rows' => count($rows), 'invalid_rows' => $batch->error_count]);

            return $batch;
        });
    }

    public function fingerprint(IngestionBatch $batch): string
    {
        return hash('sha256', json_encode([$batch->file_hash, $batch->source_id, $batch->rows], JSON_THROW_ON_ERROR));
    }

    public function commit(User $actor, IngestionBatch $batch, string $fingerprint): void
    {
        DB::transaction(function () use ($actor, $batch, $fingerprint) {
            $batch = IngestionBatch::query()->lockForUpdate()->findOrFail($batch->id);
            Gate::forUser($actor)->authorize('commit', $batch);
            if (! hash_equals($this->fingerprint($batch), $fingerprint)) {
                throw ValidationException::withMessages(['preview_hash' => 'The preview changed. Reload before committing.']);
            }
            if ($batch->status === 'committed') {
                return;
            }
            if ($batch->status !== 'preview' || $batch->error_count > 0) {
                throw ValidationException::withMessages(['batch' => 'Only a valid, unreversed preview can be committed.']);
            }
            $this->writer->lockLgu((int) $this->access->organization()->lgu_id);
            foreach ($batch->rows as $row) {
                try {
                    $record = $this->writer->create($actor, [...$row['data'], 'source_id' => $batch->source_id], $batch->id);
                    $this->writer->submit($actor, $record, ['lock_version' => $record->lock_version]);
                } catch (ValidationException $e) {
                    throw ValidationException::withMessages(['batch' => 'Row '.$row['line'].': '.collect($e->errors())->flatten()->implode(' ')]);
                }
            }
            $batch->update(['status' => 'committed', 'committed_at' => now()]);
            $this->audit->record($actor, 'arrivals.import_committed', $batch, $batch->organization_id, ['rows' => count($batch->rows)]);
        });
    }

    public function reverse(User $actor, IngestionBatch $batch, string $reason): void
    {
        DB::transaction(function () use ($actor, $batch, $reason) {
            $batch = IngestionBatch::query()->lockForUpdate()->findOrFail($batch->id);
            Gate::forUser($actor)->authorize('reverse', $batch);
            if ($batch->status === 'reversed') {
                return;
            }
            if ($batch->status !== 'committed') {
                throw ValidationException::withMessages(['batch' => 'Commit the batch before reversing it.']);
            }
            $this->writer->lockLgu((int) $this->access->organization()->lgu_id);
            foreach ($batch->observations()->orderBy('id')->lockForUpdate()->get() as $record) {
                $this->writer->assertNoSuccessor($record);
                if ($record->status === ObservationStatus::Corrected) {
                    throw ValidationException::withMessages(['batch' => 'A batch record has an approved correction. Reconcile its current revision individually.']);
                }
                if ($record->status !== ObservationStatus::Voided) {
                    $record->update(['status' => ObservationStatus::Voided, 'void_reason' => $reason, 'lock_version' => $record->lock_version + 1]);
                    $this->audit->record($actor, 'arrivals.voided', $record, $record->organization_id, ['reason' => $reason, 'batch_id' => $batch->id]);
                }
            }
            $batch->update(['status' => 'reversed', 'reversed_at' => now(), 'reversal_reason' => $reason]);
            $this->audit->record($actor, 'arrivals.import_reversed', $batch, $batch->organization_id, ['reason' => $reason]);
        });
    }

    /**
     * @return list<array<string,mixed>> */
    private function parse(UploadedFile $file): array
    {
        $stream = fopen($file->getPathname(), 'rb');
        if ($stream === false) {
            throw ValidationException::withMessages(['file' => 'The CSV could not be read.']);
        }
        try {
            $headers = fgetcsv($stream, 0, ',', '"', '');
            if ($headers) {
                $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', $headers[0] ?? '');
            }
            if ($headers !== self::HEADERS) {
                throw ValidationException::withMessages(['file' => 'Use the exact CSV template columns and order. Export Excel files as CSV UTF-8.']);
            }
            $rows = [];
            while (($values = fgetcsv($stream, 0, ',', '"', '')) !== false) {
                if (count($rows) >= 500) {
                    throw ValidationException::withMessages(['file' => 'Split the file into batches of at most 500 rows.']);
                }
                if (count($values) !== count(self::HEADERS)) {
                    throw ValidationException::withMessages(['file' => 'Every CSV row must have exactly nine columns.']);
                }
                foreach ($values as $value) {
                    if (! mb_check_encoding($value ?? '', 'UTF-8') || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $value ?? '') || preg_match('/^\s*[=+@-]/u', $value ?? '')) {
                        throw ValidationException::withMessages(['file' => 'Use UTF-8 text without formulas, control characters, or negative values.']);
                    }
                }
                $row = array_combine(self::HEADERS, array_map(fn ($v) => trim($v ?? ''), $values));
                if ($row['listing_id'] === '') {
                    $row['listing_id'] = null;
                }
                $rows[] = $row;
            }
            if ($rows === []) {
                throw ValidationException::withMessages(['file' => 'Include at least one observation.']);
            }

            return $rows;
        } finally {
            fclose($stream);
        }
    }

    /**
     * @param array<string,mixed> $a
     * @param array<string,mixed> $b */
    private function overlaps(array $a, array $b): bool
    {
        return $a['metric_code'] === $b['metric_code'] && $a['reporting_unit'] === $b['reporting_unit'] && $a['listing_id'] === $b['listing_id']
            && ($a['visitor_origin'] === $b['visitor_origin'] || $a['visitor_origin'] === 'all' || $b['visitor_origin'] === 'all')
            && $a['period_start'] <= $b['period_end'] && $a['period_end'] >= $b['period_start'];
    }
}
