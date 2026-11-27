<?php

use App\Models\ArrivalObservation;
use App\Models\IngestionBatch;
use App\Services\ArrivalImports;
use App\Services\Audit;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => arrivalSetup());

test('CSV preview validates without writing observations and commit submits the whole valid file', function () {
    $author = tenantMember();
    $source = arrivalSource($author);
    $batch = arrivalPreview($author, $source);
    expect($batch->status)->toBe('preview')->and($batch->error_count)->toBe(0)->and(ArrivalObservation::query()->count())->toBe(0);
    $this->get(route('arrival-imports.show', $batch))->assertOk()->assertInertia(fn (Assert $p) => $p->where('row_count', 3)->has('rows', 3)->missing('batch.rows'));
    arrivalCommit($batch)->assertRedirect();
    expect($batch->refresh()->status)->toBe('committed')->and(ArrivalObservation::query()->count())->toBe(3);
    expect(ArrivalObservation::query()->where('status', 'submitted')->count())->toBe(3);
    $this->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->has('series', 0));
    $this->assertDatabaseHas('audit_logs', ['action' => 'arrivals.import_committed', 'subject_id' => $batch->id]);
});

test('repeat preview and commit are idempotent and never duplicate counts', function () {
    $author = tenantMember();
    $source = arrivalSource($author);
    $first = arrivalPreview($author, $source);
    $second = arrivalPreview($author, $source);
    expect($second->id)->toBe($first->id)->and(IngestionBatch::query()->count())->toBe(1);
    arrivalCommit($first)->assertRedirect();
    arrivalCommit($second)->assertRedirect();
    expect(ArrivalObservation::query()->count())->toBe(3);
});

test('invalid fixture rows persist useful preview errors and prevent the entire commit', function () {
    $author = tenantMember();
    $batch = arrivalPreview($author, arrivalSource($author), 'invalid.csv');
    expect($batch->error_count)->toBe(3)->and($batch->rows[0]['line'])->toBe(2)->and($batch->rows[0]['errors'])->toHaveKey('period_end');
    arrivalCommit($batch)->assertUnprocessable()->assertJsonValidationErrors('batch');
    expect(ArrivalObservation::query()->count())->toBe(0);
});

test('duplicate fixture rows and contradictory source figures require reconciliation', function () {
    $author = tenantMember();
    $source = arrivalSource($author);
    $batch = arrivalPreview($author, $source, 'duplicates.csv');
    expect($batch->error_count)->toBe(1)->and($batch->rows[1]['errors'])->toHaveKey('duplicate');
    arrivalCommit($batch)->assertUnprocessable();
    arrivalDraft($author);
    $other = arrivalPreview($author, $source);
    expect($other->error_count)->toBeGreaterThan(0)->and($other->rows[0]['errors'])->toHaveKey('period_start');
});

test('stale previews revalidate against new competing records and roll back every imported row', function () {
    $author = tenantMember();
    $source = arrivalSource($author);
    $batch = arrivalPreview($author, $source);
    arrivalDraft($author, ['metric_code' => 'accommodation_checkins'], $source);
    arrivalCommit($batch)->assertUnprocessable()->assertJsonValidationErrors('batch');
    expect(ArrivalObservation::query()->count())->toBe(1)->and($batch->refresh()->status)->toBe('preview');
    expect(ArrivalObservation::query()->where('batch_id', $batch->id)->count())->toBe(0);
});

test('preview fingerprints prevent committing a different validation snapshot', function () {
    $author = tenantMember();
    $batch = arrivalPreview($author, arrivalSource($author));
    $this->postJson(route('arrival-imports.commit', $batch), ['preview_hash' => str_repeat('0', 64)])->assertUnprocessable()->assertJsonValidationErrors('preview_hash');
    expect(ArrivalObservation::query()->count())->toBe(0);
});

test('import commits and their audit events roll back together on failure', function () {
    $author = tenantMember();
    $batch = arrivalPreview($author, arrivalSource($author));
    $this->mock(Audit::class, fn ($m) => $m->shouldReceive('record')->andThrow(new RuntimeException('Synthetic audit failure')));
    $this->withoutExceptionHandling();
    expect(fn () => arrivalCommit($batch))->toThrow(RuntimeException::class);
    expect(ArrivalObservation::query()->count())->toBe(0)->and($batch->refresh()->status)->toBe('preview');
});

test('reversing an approved import withdraws counts without deleting its provenance', function () {
    $office = tenantMember();
    $author = tenantMember('lgu_staff', $office->organization);
    $batch = arrivalPreview($author, arrivalSource($author));
    arrivalCommit($batch)->assertRedirect();
    foreach ($batch->observations()->get() as $record) {
        arrivalApprove($record, $author, $office);
    }
    arrivalActAs($office)->postJson(route('arrival-imports.reverse', $batch), ['reason' => 'Synthetic source file was recalled by the reporting office.'])->assertRedirect();
    expect($batch->refresh()->status)->toBe('reversed')->and($batch->observations()->where('status', 'voided')->count())->toBe(3);
    expect(ArrivalObservation::query()->count())->toBe(3);
    $this->get(route('arrival-reports.index'))->assertInertia(fn (Assert $p) => $p->has('series', 0));
    arrivalCommit($batch)->assertUnprocessable();
});

test('an import with an approved correction must be reconciled individually before reversal', function () {
    $office = tenantMember();
    $author = tenantMember('lgu_staff', $office->organization);
    $batch = arrivalPreview($author, arrivalSource($author));
    arrivalCommit($batch)->assertRedirect();
    $old = $batch->observations()->firstOrFail();
    arrivalApprove($old, $author, $office);
    arrivalActAs($author)->postJson(route('arrivals.correct', $old), ['lock_version' => $old->refresh()->lock_version, 'value' => 90, 'source_id' => $old->source_id, 'reason' => 'Synthetic correction after import approval.'])->assertRedirect();
    $new = ArrivalObservation::query()->orderByDesc('id')->firstOrFail();
    arrivalApprove($new, $author, $office);
    arrivalActAs($office)->postJson(route('arrival-imports.reverse', $batch), ['reason' => 'Synthetic attempted whole batch reversal.'])->assertUnprocessable();
    expect($batch->refresh()->status)->toBe('committed')->and($new->refresh()->status->value)->toBe('verified');
    expect($batch->observations()->where('status', 'voided')->count())->toBe(0);
});

test('CSV imports reject malformed headers formulas binary files and incorrect extensions', function (string $name, string $content) {
    $author = tenantMember();
    $file = UploadedFile::fake()->createWithContent($name, $content);
    arrivalActAs($author)->postJson(route('arrival-imports.preview'), ['source_id' => arrivalSource($author)->id, 'file' => $file])->assertUnprocessable();
    expect(IngestionBatch::query()->count())->toBe(0)->and(ArrivalObservation::query()->count())->toBe(0);
})->with([
    ['arrivals.csv', "name,value\nSynthetic person,1\n"],
    ['arrivals.xlsx', "metric_code,metric_version,reporting_unit,listing_id,visitor_origin,period_start,period_end,grain,value\n"],
    ['arrivals.csv', "metric_code,metric_version,reporting_unit,listing_id,visitor_origin,period_start,period_end,grain,value\nvisits,1,lgu,,all,2026-01-01,2026-01-31,monthly,=1+1\n"],
    ['arrivals.csv', "metric_code,metric_version,reporting_unit,listing_id,visitor_origin,period_start,period_end,grain,value\nvisits,1,lgu\n"],
    ['arrivals.csv', "metric_code,metric_version,reporting_unit,listing_id,visitor_origin,period_start,period_end,grain,value\n"],
    ['arrivals.csv', "%PDF-1.7\x00\x01\x02"],
]);

test('UTF-8 BOM exports from Excel are accepted', function () {
    $author = tenantMember();
    $file = UploadedFile::fake()->createWithContent('excel-export.csv', "\xEF\xBB\xBF".file_get_contents(base_path('tests/Fixtures/arrivals/valid.csv')));
    arrivalActAs($author)->post(route('arrival-imports.preview'), ['source_id' => arrivalSource($author)->id, 'file' => $file])->assertRedirect();
    expect(IngestionBatch::query()->sole()->error_count)->toBe(0);
});

test('file size and row count limits reject the whole upload', function () {
    $author = tenantMember();
    $source = arrivalSource($author);
    arrivalActAs($author)->postJson(route('arrival-imports.preview'), ['source_id' => $source->id, 'file' => UploadedFile::fake()->create('big.csv', 2049, 'text/csv')])->assertUnprocessable();
    $csv = implode(',', ArrivalImports::HEADERS)."\n".str_repeat("visits,1,lgu,,all,2026-01-01,2026-01-31,monthly,1\n", 501);
    $this->postJson(route('arrival-imports.preview'), ['source_id' => $source->id, 'file' => UploadedFile::fake()->createWithContent('rows.csv', $csv)])->assertUnprocessable();
    expect(IngestionBatch::query()->count())->toBe(0);
});

test('a CSV template is a private Excel-compatible download with the exact contract', function () {
    $author = tenantMember();
    arrivalActAs($author)->get(route('arrival-imports.template'))->assertOk()->assertHeader('Content-Type', 'text/csv; charset=UTF-8')->assertSee(implode(',', ArrivalImports::HEADERS), false);
});
