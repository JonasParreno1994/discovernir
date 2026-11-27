<?php

use App\Models\ArrivalObservation;
use App\Models\CatalogListing;
use App\Models\MetricDefinition;
use App\Models\Organization;
use App\Models\Region;
use App\Models\ReportingGrant;
use App\Services\ArrivalImports;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => arrivalSetup());

test('LGU A cannot read submit correct review withdraw or import LGU B records', function () {
    $a = tenantMember();
    $b = tenantMember();
    $record = arrivalReported($b);
    arrivalActAs($a)->get(route('arrivals.show', $record))->assertForbidden()->assertDontSee($record->source->document_ref);
    foreach (['submit', 'correct', 'review', 'void'] as $operation) {
        $this->postJson(route('arrivals.'.$operation, $record), ['lock_version' => 1, 'value' => 9, 'source_id' => $record->source_id,
            'reason' => 'Synthetic cross-tenant attack.', 'decision' => 'approve', 'verification_confirmed' => true])->assertForbidden();
    }
    $this->postJson(route('arrivals.store'), arrivalPayload($record->source))->assertUnprocessable()->assertJsonValidationErrors('source_id');
    $this->get(route('arrival-sources.index'))->assertOk()->assertDontSee($record->source->document_ref);
    $this->get(route('arrivals.index'))->assertInertia(fn (Assert $p) => $p->has('observations.data', 0));
    expect($record->refresh()->value)->toBe(100)->and($record->status->value)->toBe('verified');
});

test('import batch IDs and preview hashes do not grant cross-tenant access', function () {
    $b = tenantMember();
    $batch = arrivalPreview($b, arrivalSource($b));
    $fingerprint = app(ArrivalImports::class)->fingerprint($batch);
    $a = tenantMember();
    arrivalActAs($a)->get(route('arrival-imports.show', $batch))->assertForbidden();
    $this->postJson(route('arrival-imports.commit', $batch), ['preview_hash' => $fingerprint])->assertForbidden();
    $this->postJson(route('arrival-imports.reverse', $batch), ['reason' => 'Synthetic cross-tenant reversal attack.'])->assertForbidden();
    expect(ArrivalObservation::query()->count())->toBe(0);
});

test('technical administrators and researchers do not bypass arrival tenant policies', function (string $type) {
    $office = tenantMember();
    $record = arrivalReported($office);
    $member = $type === 'platform' ? platformMember() : tenantMember('researcher', Organization::factory()->create(['type' => 'research', 'lgu_id' => null]));
    arrivalActAs($member)->get(route('arrivals.index'))->assertForbidden();
    $this->get(route('arrivals.show', $record))->assertForbidden();
    $this->get(route('arrival-reports.index'))->assertForbidden();
    $this->get(route('arrival-reports.aggregate'))->assertForbidden();
    $this->postJson(route('arrivals.store'), arrivalPayload($record->source))->assertForbidden();
})->with(['platform', 'research']);

test('approved reporting grants expose aggregates without exposing source observations or documents', function () {
    $office = tenantMember();
    $record = arrivalReported($office);
    $analyst = arrivalAnalyst($office);
    arrivalGrant($office, $analyst);
    arrivalActAs($analyst)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertOk()
        ->assertInertia(fn (Assert $p) => $p->has('groups', 1)->where('groups.0.total', 100))->assertDontSee($record->source->document_ref);
    $this->get(route('arrivals.show', $record))->assertForbidden();
    $this->get(route('arrival-sources.index'))->assertForbidden();
    $this->postJson(route('arrivals.void', $record), ['lock_version' => 1, 'reason' => 'Synthetic analyst editing attempt.'])->assertForbidden();
});

test('revoked expired unavailable and geographically unrelated grants stop exposing data immediately', function (string $change) {
    $office = tenantMember();
    arrivalReported($office);
    $analyst = arrivalAnalyst($office);
    $grant = arrivalGrant($office, $analyst);
    match ($change) {
        'revoked' => $grant->update(['revoked_at' => now()]),
        'expired' => $grant->update(['expires_at' => now()->subMinute()]),
        'suspended_office' => $office->organization->update(['is_active' => false]),
        'unverified_office' => $office->organization->update(['verification_status' => 'pending']),
        'unrelated_region' => $analyst->organization->update(['region_id' => Region::factory()->create()->id]),
    };
    arrivalActAs($analyst)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertOk()->assertInertia(fn (Assert $p) => $p->has('groups', 0));
})->with(['revoked', 'expired', 'suspended_office', 'unverified_office', 'unrelated_region']);

test('an independent city is never shared with a province without explicit authority', function () {
    $city = tenantMember();
    $city->organization->lgu->update(['independent_admin_status' => true, 'classification' => 'highly_urbanized_city']);
    arrivalReported($city);
    $province = arrivalAnalyst($city, 'province');
    arrivalActAs($province)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->has('groups', 0));
    arrivalActAs($city)->postJson(route('arrival-sharing.store'), ['grantee_id' => $province->organization_id, 'authority_reference' => 'Synthetic explicit independent city authority.', 'expires_at' => '2027-01-31'])->assertUnprocessable()->assertJsonValidationErrors('independent_authority_confirmed');
    arrivalGrant($city, $province);
    arrivalActAs($province)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->where('groups.0.total', 100));
});

test('only an LGU administrator may grant revoke or review sharing authority', function () {
    $office = tenantMember();
    $staff = tenantMember('lgu_staff', $office->organization);
    $analyst = arrivalAnalyst($office);
    $grant = arrivalGrant($office, $analyst);
    arrivalActAs($staff)->postJson(route('arrival-sharing.store'), ['grantee_id' => $analyst->organization_id])->assertForbidden();
    $this->postJson(route('arrival-sharing.revoke', $grant), ['reason' => 'Synthetic staff self elevation attempt.'])->assertForbidden();
    $other = tenantMember();
    arrivalActAs($other)->postJson(route('arrival-sharing.revoke', $grant), ['reason' => 'Synthetic other LGU authority attempt.'])->assertForbidden();
    arrivalActAs($office)->postJson(route('arrival-sharing.revoke', $grant), ['reason' => 'Synthetic reporting authority has expired.'])->assertRedirect();
    expect($grant->refresh()->revoked_at)->not->toBeNull();
});

test('suspended memberships and inactive organizations lose access on the next request', function (string $change) {
    $office = tenantMember();
    $record = arrivalReported($office);
    arrivalActAs($office)->get(route('arrivals.show', $record))->assertOk();
    if ($change === 'membership') {
        $office->update(['status' => 'suspended']);
    } else {
        $office->organization->update(['is_active' => false]);
    }
    $this->get(route('arrivals.show', $record))->assertForbidden();
})->with(['membership', 'organization']);

test('enterprise reports stay attached to their own approved enterprise and require LGU approval', function () {
    $office = tenantMember();
    $organization = Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $office->organization->lgu_id]);
    $owner = tenantMember('enterprise_owner', $organization);
    $listing = CatalogListing::factory()->create(['organization_id' => $organization->id]);
    $listing->latestRevision->update(['status' => 'approved']);
    $listing->update(['published_revision_id' => $listing->latest_revision_id]);
    $record = arrivalDraft($owner, ['metric_code' => 'accommodation_checkins', 'reporting_unit' => 'enterprise', 'listing_id' => $listing->id]);
    arrivalActAs($office)->get(route('arrivals.show', $record))->assertForbidden();
    arrivalActAs($owner)->postJson(route('arrivals.store'), arrivalPayload($record->source, ['period_start' => '2026-02-01', 'period_end' => '2026-02-28']))->assertUnprocessable()->assertJsonValidationErrors('reporting_unit');
    $this->postJson(route('arrivals.submit', $record), ['lock_version' => 1])->assertRedirect();
    arrivalActAs($office)->get(route('arrivals.queue'))->assertInertia(fn (Assert $p) => $p->has('observations.data', 1));
    arrivalApprove($record, $owner, $office);
    arrivalActAs($owner)->postJson(route('arrivals.review', $record), ['lock_version' => 3])->assertForbidden();
});

test('foreign and unapproved catalog entity IDs cannot attach statistics to another LGU', function () {
    $office = tenantMember();
    $source = arrivalSource($office);
    $foreign = CatalogListing::factory()->create();
    arrivalActAs($office)->postJson(route('arrivals.store'), arrivalPayload($source, ['reporting_unit' => 'attraction', 'listing_id' => $foreign->id]))->assertUnprocessable()->assertJsonValidationErrors('listing_id');
    $local = CatalogListing::factory()->create(['organization_id' => $office->organization_id]);
    $this->postJson(route('arrivals.store'), arrivalPayload($source, ['reporting_unit' => 'attraction', 'listing_id' => $local->id]))->assertUnprocessable()->assertJsonValidationErrors('listing_id');
});

test('guests cannot read arrival pages or perform private imports', function () {
    foreach (['arrivals.index', 'arrivals.create', 'arrivals.queue', 'arrival-sources.index', 'arrival-imports.index', 'arrival-imports.template', 'arrival-reports.index', 'arrival-reports.aggregate', 'arrival-sharing.index'] as $name) {
        $this->get(route($name))->assertRedirect(route('login'));
    }
    $this->post(route('arrival-imports.preview'))->assertRedirect(route('login'));
});

test('LGU reports ignore forged organization and LGU query parameters', function () {
    $a = tenantMember();
    $b = tenantMember();
    arrivalReported($a, overrides: ['value' => 7]);
    $secret = arrivalReported($b, overrides: ['value' => 999]);
    arrivalActAs($a)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31', 'lgu_id' => $b->organization->lgu_id, 'organization_id' => $b->organization_id]))
        ->assertInertia(fn (Assert $p) => $p->has('series', 1)->where('series.0.total', 7))->assertDontSee($secret->source->document_ref);
});

test('revoking a membership between preview and commit prevents every write', function () {
    $office = tenantMember();
    $batch = arrivalPreview($office, arrivalSource($office));
    $office->update(['status' => 'suspended']);
    arrivalCommit($batch)->assertForbidden();
    expect(ArrivalObservation::query()->count())->toBe(0);
});

test('sharing rejects unrelated grantees expired authority and missing references', function () {
    $office = tenantMember();
    $other = tenantMember();
    $analyst = arrivalAnalyst($other);
    $payload = ['grantee_id' => $analyst->organization_id, 'expires_at' => '2027-01-31', 'authority_reference' => 'Synthetic explicit authority.', 'independent_authority_confirmed' => true];
    arrivalActAs($office)->postJson(route('arrival-sharing.store'), $payload)->assertUnprocessable()->assertJsonValidationErrors('grantee_id');
    $local = arrivalAnalyst($office);
    $this->postJson(route('arrival-sharing.store'), [...$payload, 'grantee_id' => $local->organization_id, 'expires_at' => '2026-01-01'])->assertUnprocessable()->assertJsonValidationErrors('expires_at');
    $this->postJson(route('arrival-sharing.store'), [...$payload, 'grantee_id' => $local->organization_id, 'authority_reference' => ''])->assertUnprocessable()->assertJsonValidationErrors('authority_reference');
    expect(ReportingGrant::query()->count())->toBe(0);
});
test('database ownership constraints reject foreign entities kinds and correction predecessors', function (string $case) {
    $office = tenantMember();
    $other = tenantMember();
    $foreign = arrivalReported($other);
    $listing = CatalogListing::factory()->create(['organization_id' => $other->organization_id]);
    $local = CatalogListing::factory()->create(['organization_id' => $office->organization_id]);
    $overrides = match ($case) {
        'lgu' => ['reporting_unit' => 'attraction', 'listing_id' => $listing->id],
        'kind' => ['metric_definition_id' => MetricDefinition::query()->where('code', 'tickets')->value('id'), 'reporting_unit' => 'enterprise', 'listing_id' => $local->id],
        'correction' => ['replaces_id' => $foreign->id],
    };
    expect(fn () => DB::transaction(fn () => arrivalReported($office, overrides: $overrides)))->toThrow(QueryException::class);
})->with(['lgu', 'kind', 'correction']);
