<?php

use App\Models\CatalogListing;
use App\Models\Lgu;
use App\Models\MetricDefinition;
use App\Models\Organization;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => arrivalSetup());

test('reports keep visitors visits check-ins overnight guests and tickets separate', function () {
    $office = tenantMember();
    foreach (['unique_visitors' => 75, 'visits' => 100, 'accommodation_checkins' => 40, 'overnight_guests' => 30, 'tickets' => 90] as $code => $count) {
        arrivalReported($office, $code, ['value' => $count]);
    }
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertOk()
        ->assertInertia(function (Assert $p) {
            $p->has('series', 5)->missing('total');
            $series = collect($p->toArray()['props']['series'])->keyBy('metric_code');
            expect($series['unique_visitors']['total'])->toBeNull()->and($series['overnight_guests']['total'])->toBeNull()
                ->and($series['visits']['total'])->toBe(100)->and($series['accommodation_checkins']['total'])->toBe(40)->and($series['tickets']['total'])->toBe(90);
        });
});

test('compatible event periods add while missing periods remain unknown instead of zero', function () {
    $office = tenantMember();
    $source = arrivalSource($office);
    arrivalReported($office, overrides: ['value' => 10], source: $source);
    arrivalReported($office, overrides: ['period_start' => '2026-03-01', 'period_end' => '2026-03-31', 'value' => 20], source: $source);
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-03-31']))->assertInertia(fn (Assert $p) => $p->where('series.0.total', 30)->where('series.0.missing_periods.count', 1)->where('series.0.missing_periods.examples.0', '2026-02-01')->has('series.0.points', 2));
});

test('unique visitors never add across reporting periods', function () {
    $office = tenantMember();
    $source = arrivalSource($office);
    arrivalReported($office, 'unique_visitors', ['value' => 10], $source);
    arrivalReported($office, 'unique_visitors', ['period_start' => '2026-02-01', 'period_end' => '2026-02-28', 'value' => 20], $source);
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-02-28']))->assertInertia(fn (Assert $p) => $p->has('series', 1)->where('series.0.total', null)->has('series.0.points', 2));
});

test('metric versions entities origins grains and source protocols cannot share a series total', function () {
    $office = tenantMember();
    $source = arrivalSource($office);
    $metric = MetricDefinition::query()->where('code', 'visits')->firstOrFail();
    $version2 = $metric->replicate();
    $version2->version = 2;
    $version2->save();
    $listing = CatalogListing::factory()->create(['organization_id' => $office->organization_id]);
    arrivalReported($office, source: $source);
    arrivalReported($office, overrides: ['metric_definition_id' => $version2->id, 'period_start' => '2026-02-01', 'period_end' => '2026-02-28'], source: $source);
    arrivalReported($office, overrides: ['reporting_unit' => 'attraction', 'listing_id' => $listing->id], source: $source);
    arrivalReported($office, overrides: ['visitor_origin' => 'domestic'], source: $source);
    arrivalReported($office, overrides: ['grain' => 'daily', 'period_start' => '2026-03-01', 'period_end' => '2026-03-01'], source: $source);
    $otherSource = arrivalSource($office, ['methodology' => 'Synthetic changed counting protocol.', 'protocol_hash' => hash('sha256', 'changed-protocol')]);
    arrivalReported($office, overrides: ['period_start' => '2026-04-01', 'period_end' => '2026-04-30'], source: $otherSource);
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-04-30']))->assertInertia(fn (Assert $p) => $p->has('series', 6)->missing('total'));
});

test('aggregate views sum only compatible event counts from explicitly granted LGUs', function () {
    $a = tenantMember();
    $lgu = Lgu::factory()->create(['province_id' => $a->organization->lgu->province_id]);
    $b = tenantMember(organization: Organization::factory()->create(['lgu_id' => $lgu->id]));
    $outsider = tenantMember();
    $analyst = arrivalAnalyst($a);
    foreach ([[$a, 10], [$b, 20], [$outsider, 900]] as [$office,$count]) {
        arrivalReported($office, overrides: ['value' => $count]);
        arrivalReported($office, 'unique_visitors', ['value' => $count]);
    }
    arrivalGrant($a, $analyst);
    arrivalGrant($b, $analyst);
    arrivalActAs($analyst)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertOk()->assertInertia(function (Assert $p) {
        $p->where('granted_offices', 2)->has('groups', 2)->missing('total');
        $groups = collect($p->toArray()['props']['groups'])->keyBy('metric_code');
        expect($groups['visits']['total'])->toBe(30)->and($groups['visits']['included_lgus'])->toBe(2)
            ->and($groups['unique_visitors']['total'])->toBeNull();
    });
});

test('aggregate groups separate periods protocols and origin definitions', function () {
    $office = tenantMember();
    $analyst = arrivalAnalyst($office);
    arrivalGrant($office, $analyst);
    arrivalReported($office);
    arrivalReported($office, overrides: ['period_start' => '2026-02-01', 'period_end' => '2026-02-28']);
    $source = arrivalSource($office, ['protocol_hash' => hash('sha256', 'another-protocol'), 'methodology' => 'Synthetic different counting methodology.']);
    arrivalReported($office, overrides: ['period_start' => '2026-03-01', 'period_end' => '2026-03-31'], source: $source);
    arrivalReported($office, overrides: ['visitor_origin' => 'domestic']);
    arrivalActAs($analyst)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-03-31']))->assertInertia(fn (Assert $p) => $p->has('groups', 4)->missing('total'));
});

test('enterprise and attraction counts never become an inferred LGU-wide aggregate', function () {
    $office = tenantMember();
    $analyst = arrivalAnalyst($office);
    arrivalGrant($office, $analyst);
    $listing = CatalogListing::factory()->create(['organization_id' => $office->organization_id]);
    arrivalReported($office, overrides: ['reporting_unit' => 'attraction', 'listing_id' => $listing->id]);
    arrivalActAs($analyst)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->has('groups', 0));
});

test('draft submitted rejected corrected and voided revisions never enter approved totals', function () {
    $office = tenantMember();
    foreach (['draft', 'submitted', 'rejected', 'corrected', 'voided'] as $status) {
        arrivalReported($office, overrides: ['status' => $status]);
    }
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->has('series', 0));
});

test('inconsistent legacy overlaps and duplicate LGU summaries withhold totals', function () {
    $office = tenantMember();
    $analyst = arrivalAnalyst($office);
    $source = arrivalSource($office);
    arrivalReported($office, source: $source);
    arrivalReported($office, source: $source);
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->where('series.0.total', null));
    arrivalGrant($office, $analyst);
    arrivalActAs($analyst)->get(route('arrival-reports.aggregate', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->where('groups.0.total', null));
});

test('report date windows must be valid complete and bounded', function (array $filters) {
    $office = tenantMember();
    arrivalActAs($office)->getJson(route('arrival-reports.index', $filters))->assertUnprocessable();
})->with([
    [['start' => '2026-02-01', 'end' => '2026-01-01']],
    [['start' => '2026-01-01', 'end' => '2027-01-01']],
    [['start' => '2010-01-01', 'end' => '2026-01-01']],
    [['start' => 'bad-date', 'end' => '2026-01-01']],
]);

test('arrival pages expose only server-authorized navigation and private cache headers', function () {
    $office = tenantMember();
    arrivalActAs($office)->get(route('arrivals.create'))->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertInertia(fn (Assert $p) => $p->where('tenancy.canManageArrivals', true)->where('tenancy.canReviewArrivals', true)->where('tenancy.canViewArrivalAggregates', false));
    foreach (['arrival-sources.index', 'arrival-imports.index', 'arrival-sharing.index', 'arrivals.queue'] as $name) {
        $this->get(route($name))->assertOk();
    }
    $platform = platformMember();
    arrivalActAs($platform)->get(route('dashboard'))->assertInertia(fn (Assert $p) => $p->where('tenancy.canManageArrivals', false)->where('tenancy.canViewArrivalAggregates', false));
});

test('completeness measures complete expected calendar periods without filling gaps', function () {
    $office = tenantMember();
    arrivalReported($office);
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-03-31']))->assertInertia(fn (Assert $p) => $p->where('series.0.missing_periods.expected', 3)->where('series.0.missing_periods.reported', 1)->where('series.0.missing_periods.percent', 33.3));
});

test('LGU reports include approved local enterprise evidence while drafts stay private', function () {
    $office = tenantMember();
    $staff = tenantMember('lgu_staff', $office->organization);
    $enterprise = Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $office->organization->lgu_id]);
    $owner = tenantMember('enterprise_owner', $enterprise);
    $listing = CatalogListing::factory()->create(['organization_id' => $enterprise->id]);
    $record = arrivalReported($owner, 'accommodation_checkins', ['reporting_unit' => 'enterprise', 'listing_id' => $listing->id]);
    arrivalReported($owner, 'tickets', ['reporting_unit' => 'enterprise', 'listing_id' => $listing->id, 'status' => 'draft']);
    arrivalActAs($staff)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->has('series', 1)->where('series.0.reporting_unit', 'enterprise'));
    $this->get(route('arrivals.show', $record))->assertOk();
});

test('truncated reports withhold totals and completeness instead of presenting partial figures as complete', function () {
    $office = tenantMember();
    $record = arrivalReported($office);
    $attributes = $record->getAttributes();
    unset($attributes['id']);
    foreach (array_chunk(array_fill(0, 2000, $attributes), 250) as $chunk) {
        DB::table('arrival_observations')->insert($chunk);
    }
    arrivalActAs($office)->get(route('arrival-reports.index', ['start' => '2026-01-01', 'end' => '2026-01-31']))->assertInertia(fn (Assert $p) => $p->where('truncated', true)->where('series.0.total', null)->where('series.0.missing_periods', null));
});
