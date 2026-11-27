<?php

use App\Actions\AccountProfile;
use App\Models\ArrivalObservation;
use App\Models\DataSource;
use App\Models\MetricDefinition;
use App\Services\Audit;
use Carbon\CarbonImmutable;
use Database\Seeders\MetricDefinitionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => arrivalSetup());

test('arrival source registration records provenance without approving counts', function () {
    $member = tenantMember();
    arrivalActAs($member)->postJson(route('arrival-sources.store'), ['agency' => 'Synthetic tourism office', 'source_type' => 'manual_report',
        'document_ref' => 'SYNTHETIC-2026-001', 'collected_at' => '2026-02-01', 'authority_status' => 'reported',
        'methodology' => 'Synthetic manual event count from the register.', 'coverage' => 'Synthetic LGU reporting frame.', 'deduplication_method' => null])->assertRedirect();
    $source = DataSource::query()->sole();
    expect($source->organization_id)->toBe($member->organization_id)->and($source->created_by)->toBe($member->user_id)
        ->and($source->protocol_hash)->toHaveLength(64)->and(ArrivalObservation::query()->count())->toBe(0);
    $this->assertDatabaseHas('audit_logs', ['action' => 'arrivals.source_registered', 'subject_id' => $source->id]);
    $this->patchJson('/arrival-sources', ['agency' => 'Changed'])->assertStatus(405);
});

test('zero counts remain distinct from missing data and carry a quality flag', function () {
    $author = tenantMember('lgu_staff');
    $record = arrivalDraft($author, ['value' => 0]);
    expect($record->status->value)->toBe('draft')->and($record->value)->toBe(0)->and($record->quality_flags)->toContain('zero_count');
    arrivalActAs($author)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))
        ->assertOk()->assertInertia(fn (Assert $p) => $p->has('series', 0));
});

test('independent review verifies the source and adds only approved observations to reports', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $record = arrivalDraft($author);
    arrivalApprove($record, $author, $reviewer);
    expect($record->refresh()->status->value)->toBe('verified')->and($record->reviewed_by)->toBe($reviewer->user_id)
        ->and($record->submitted_by)->toBe($author->user_id);
    $this->assertDatabaseHas('audit_logs', ['action' => 'arrivals.verified', 'subject_id' => $record->id]);
    $this->get(route('arrivals.show', $record))->assertOk()->assertInertia(fn (Assert $p) => $p->where('observation.source.document_ref', $record->source->document_ref));
});

test('both the creator and a different submitter are denied self approval', function () {
    $creator = tenantMember();
    $submitter = tenantMember('lgu_admin', $creator->organization);
    $third = tenantMember('lgu_admin', $creator->organization);
    $record = arrivalDraft($creator);
    arrivalActAs($submitter)->postJson(route('arrivals.submit', $record), ['lock_version' => 1])->assertRedirect();
    foreach ([$creator, $submitter] as $member) {
        arrivalActAs($member)->postJson(route('arrivals.review', $record), ['lock_version' => 2, 'decision' => 'approve',
            'reason' => 'Synthetic attempted self approval.', 'verification_confirmed' => true])->assertForbidden();
    }
    arrivalApprove($record, $creator, $third);
});

test('corrections keep an approved value live until the replacement is independently approved', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $record = arrivalDraft($author);
    arrivalApprove($record, $author, $reviewer);
    arrivalActAs($author)->postJson(route('arrivals.correct', $record), ['lock_version' => $record->refresh()->lock_version, 'value' => 90,
        'source_id' => $record->source_id, 'reason' => 'Synthetic reconciliation removed duplicate register lines.'])->assertRedirect();
    $correction = ArrivalObservation::query()->orderByDesc('id')->firstOrFail();
    expect($correction->replaces_id)->toBe($record->id)->and($correction->revision)->toBe(2)->and($record->refresh()->value)->toBe(100)->and($record->status->value)->toBe('verified');
    $this->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->where('series.0.total', 100));
    arrivalApprove($correction, $author, $reviewer);
    expect($record->refresh()->status->value)->toBe('corrected')->and($record->value)->toBe(100);
    arrivalActAs($author)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->where('series.0.total', 90)->has('series.0.points', 1));
});

test('rejected counts can be revised without overwriting their evidence', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $record = arrivalDraft($author);
    $this->postJson(route('arrivals.submit', $record), ['lock_version' => 1])->assertRedirect();
    arrivalActAs($reviewer)->postJson(route('arrivals.review', $record), ['lock_version' => 2, 'decision' => 'reject',
        'reason' => 'Synthetic source reconciliation is required.'])->assertRedirect();
    arrivalActAs($author)->postJson(route('arrivals.correct', $record), ['lock_version' => 3, 'value' => 99,
        'source_id' => $record->source_id, 'reason' => 'Synthetic corrected register transcription.'])->assertRedirect();
    expect($record->refresh()->status->value)->toBe('rejected')->and($record->value)->toBe(100);
    arrivalApprove(ArrivalObservation::query()->orderByDesc('id')->firstOrFail(), $author, $reviewer);
    expect($record->refresh()->status->value)->toBe('corrected');
});

test('only one active correction may replace an observation and stale tokens fail safely', function () {
    $member = tenantMember();
    $record = arrivalReported($member);
    $payload = ['lock_version' => 1, 'value' => 95, 'source_id' => $record->source_id, 'reason' => 'Synthetic correction with evidence.'];
    arrivalActAs($member)->postJson(route('arrivals.correct', $record), [...$payload, 'lock_version' => 99])->assertUnprocessable()->assertJsonValidationErrors('lock_version');
    $this->postJson(route('arrivals.correct', $record), $payload)->assertRedirect();
    $this->postJson(route('arrivals.correct', $record), $payload)->assertUnprocessable()->assertJsonValidationErrors('observation');
    expect(ArrivalObservation::query()->count())->toBe(2);
});

test('withdrawal preserves audit evidence and removes the count from reports', function () {
    $member = tenantMember();
    $record = arrivalReported($member);
    arrivalActAs($member)->postJson(route('arrivals.void', $record), ['lock_version' => 1, 'reason' => 'Synthetic report withdrawn pending reconciliation.'])->assertRedirect();
    expect($record->refresh()->status->value)->toBe('voided')->and($record->value)->toBe(100);
    $this->get(route('arrival-reports.index'))->assertInertia(fn (Assert $p) => $p->has('series', 0));
    $this->assertDatabaseHas('audit_logs', ['action' => 'arrivals.voided', 'subject_id' => $record->id]);
});

test('failed audit writes roll back approval and correction replacement together', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $old = arrivalReported($author);
    arrivalActAs($author)->postJson(route('arrivals.correct', $old), ['lock_version' => 1, 'value' => 80, 'source_id' => $old->source_id, 'reason' => 'Synthetic corrected reporting evidence.'])->assertRedirect();
    $new = ArrivalObservation::query()->orderByDesc('id')->firstOrFail();
    $this->postJson(route('arrivals.submit', $new), ['lock_version' => 1])->assertRedirect();
    $this->mock(Audit::class, fn ($m) => $m->shouldReceive('record')->once()->andThrow(new RuntimeException('Synthetic audit failure')));
    $this->withoutExceptionHandling();
    expect(fn () => arrivalActAs($reviewer)->postJson(route('arrivals.review', $new), ['lock_version' => 2, 'decision' => 'approve', 'reason' => 'Synthetic source verified.', 'verification_confirmed' => true]))->toThrow(RuntimeException::class);
    expect($old->refresh()->status->value)->toBe('verified')->and($new->refresh()->status->value)->toBe('submitted');
});

test('invalid dates counts units and ownership fields reject the observation', function (array $overrides, string $field) {
    $member = tenantMember();
    $source = arrivalSource($member);
    arrivalActAs($member)->postJson(route('arrivals.store'), arrivalPayload($source, $overrides))->assertUnprocessable()->assertJsonValidationErrors($field);
    expect(ArrivalObservation::query()->count())->toBe(0);
})->with([
    [['value' => -1], 'value'], [['value' => '1.5'], 'value'], [['value' => '1e3'], 'value'], [['value' => 1000000000001], 'value'],
    [['grain' => 'daily', 'period_start' => '2026-11-23', 'period_end' => '2026-11-23'], 'period_end'],
    [['period_start' => '2026-02-30'], 'period_start'], [['period_end' => '2026-01-30'], 'period_end'],
    [['period_end' => '2027-01-31'], 'period_end'], [['period_start' => '2026-02-01'], 'period_end'],
    [['grain' => 'weekly'], 'grain'], [['grain' => 'annual'], 'period_end'], [['grain' => 'daily'], 'period_end'],
    [['metric_code' => 'rooms'], 'metric_code'], [['metric_version' => 99], 'metric_code'],
    [['reporting_unit' => 'province'], 'reporting_unit'], [['visitor_origin' => 'tourists'], 'visitor_origin'],
    [['organization_id' => 999], 'organization_id'], [['lgu_id' => 999], 'lgu_id'], [['status' => 'verified'], 'status'], [['created_by' => 999], 'created_by'],
]);

test('distinct-person metrics require documented deduplication rather than check-in inference', function (string $code) {
    $member = tenantMember();
    $source = arrivalSource($member, ['deduplication_method' => null]);
    arrivalActAs($member)->postJson(route('arrivals.store'), arrivalPayload($source, ['metric_code' => $code]))->assertUnprocessable()->assertJsonValidationErrors('source_id');
})->with(['unique_visitors', 'overnight_guests']);

test('source collection dates must cover the observed period', function () {
    $member = tenantMember();
    $source = arrivalSource($member, ['collected_at' => '2026-01-15']);
    arrivalActAs($member)->postJson(route('arrivals.store'), arrivalPayload($source))->assertUnprocessable()->assertJsonValidationErrors('source_id');
});

test('competing sources overlapping grains and all-origin subtotals require reconciliation', function (array $changes) {
    $member = tenantMember();
    arrivalDraft($member);
    $second = arrivalSource($member);
    arrivalActAs($member)->postJson(route('arrivals.store'), arrivalPayload($second, $changes))->assertUnprocessable()->assertJsonValidationErrors('period_start');
})->with([[[]], [['grain' => 'daily', 'period_start' => '2026-01-03', 'period_end' => '2026-01-03']], [['visitor_origin' => 'domestic']]]);

test('outlier flags are advisory and approval requires explicit verification', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $source = arrivalSource($author);
    foreach ([1, 2, 3] as $month) {
        $start = CarbonImmutable::create(2026, $month, 1);
        arrivalReported($author, overrides: ['period_start' => $start, 'period_end' => $start->endOfMonth(), 'value' => 5], source: $source);
    }
    $record = arrivalDraft($author, ['period_start' => '2026-04-01', 'period_end' => '2026-04-30', 'value' => 1000], $source);
    expect($record->quality_flags)->toContain('high_outlier_review');
    $this->postJson(route('arrivals.submit', $record), ['lock_version' => 1])->assertRedirect();
    arrivalActAs($reviewer)->postJson(route('arrivals.review', $record), ['lock_version' => 2, 'decision' => 'approve', 'reason' => 'Synthetic verified outlier.'])->assertUnprocessable()->assertJsonValidationErrors('verification_confirmed');
    arrivalApprove($record, $author, $reviewer);
});

test('dictionary seeding is idempotent and never rewrites a referenced version', function () {
    $metric = MetricDefinition::query()->where('code', 'visits')->firstOrFail();
    $metric->update(['definition' => 'Synthetic previously approved local version definition.']);
    $this->seed(MetricDefinitionSeeder::class);
    expect(MetricDefinition::query()->count())->toBe(5)->and($metric->refresh()->definition)->toBe('Synthetic previously approved local version definition.');
});

test('database constraints reject negative counts even outside HTTP validation', function () {
    $member = tenantMember();
    expect(fn () => DB::transaction(fn () => arrivalReported($member, overrides: ['value' => -1])))->toThrow(QueryException::class);
});

test('reporters can discard their own draft but cannot withdraw approved figures or others drafts', function () {
    $author = tenantMember('lgu_staff');
    $other = tenantMember('lgu_staff', $author->organization);
    $draft = arrivalDraft($author);
    arrivalActAs($other)->postJson(route('arrivals.void', $draft), ['lock_version' => 1, 'reason' => 'Synthetic unauthorized draft withdrawal.'])->assertForbidden();
    arrivalActAs($author)->postJson(route('arrivals.void', $draft), ['lock_version' => 1, 'reason' => 'Synthetic draft entered in error.'])->assertRedirect();
    $verified = arrivalReported($author);
    $this->postJson(route('arrivals.void', $verified), ['lock_version' => 1, 'reason' => 'Synthetic attempted approved withdrawal.'])->assertForbidden();
});

test('deleting a reporter account preserves source evidence observations and import history', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $record = arrivalDraft($author);
    arrivalApprove($record, $author, $reviewer);
    $batch = arrivalPreview($author, arrivalSource($author));
    app(AccountProfile::class)->delete($author->user);
    expect($record->refresh()->created_by)->toBeNull()->and($record->submitted_by)->toBeNull()
        ->and($record->status->value)->toBe('verified')->and($record->source->created_by)->toBeNull()
        ->and($batch->refresh()->created_by)->toBeNull();
});

test('stale submission and review versions cannot replace a newer decision', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $record = arrivalDraft($author);
    $this->postJson(route('arrivals.submit', $record), ['lock_version' => 99])->assertUnprocessable()->assertJsonValidationErrors('lock_version');
    $this->postJson(route('arrivals.submit', $record), ['lock_version' => 1])->assertRedirect();
    arrivalActAs($reviewer)->postJson(route('arrivals.review', $record), ['lock_version' => 99, 'decision' => 'approve', 'reason' => 'Synthetic stale decision payload.', 'verification_confirmed' => true])->assertUnprocessable()->assertJsonValidationErrors('lock_version');
    expect($record->refresh()->status->value)->toBe('submitted');
});
