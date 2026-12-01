<?php

use App\Models\AccommodationHistoryBatch;
use App\Models\ArrivalObservation;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Models\TouristVisit;
use App\Models\User;
use App\Services\ArrivalReadiness;
use App\Services\LguApplications;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

test('NIR administrators can see dated enterprise arrivals for every LGU, including zero-count LGUs', function () {
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $admin = OrganizationMembership::factory()->regionalAdmin($region)->create();
    $province = Province::factory()->for($region)->create();
    $lgu = Lgu::factory()->for($province)->create(['name' => 'A Test LGU']);
    $emptyLgu = Lgu::factory()->for($province)->create(['name' => 'B Test LGU']);
    $first = Organization::factory()->for($lgu)->create(['type' => 'enterprise']);
    $second = Organization::factory()->for($lgu)->create(['type' => 'enterprise', 'is_active' => false]);
    $outside = Organization::factory()->create(['type' => 'enterprise']);
    $tourist = User::factory()->create()->touristProfile()->create();

    foreach ([[$first, '2026-11-01', 3], [$second, '2026-11-30', 2], [$first, '2026-10-31', 4], [$outside, '2026-11-02', 8]] as [$office, $date, $size]) {
        TouristVisit::query()->create([
            'organization_id' => $office->id,
            'tourist_profile_id' => $tourist->id,
            'origin' => ['type' => 'domestic'],
            'visit_date' => $date,
            'visited_at' => $date.' 10:00:00',
            'party_size' => $size,
            'guest_name' => 'Private guest name',
        ]);
    }

    catalogActAs($admin)->withSession(['tourism_portal' => 'admin'])
        ->get(route('admin.tourist-arrivals.index', ['start' => '2026-11-01', 'end' => '2026-11-30']))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/tourist-arrivals')
        ->where('tenancy.canViewLguTouristArrivals', true)
        ->where('totalArrivals', 5)->where('totalCheckIns', 2)
        ->where('lgus', [
            ['id' => $lgu->id, 'name' => $lgu->name, 'province' => $province->name, 'checkIns' => 2, 'arrivals' => 5],
            ['id' => $emptyLgu->id, 'name' => $emptyLgu->name, 'province' => $province->name, 'checkIns' => 0, 'arrivals' => 0],
        ]))->assertDontSee('Private guest name');

    $this->getJson(route('admin.tourist-arrivals.index', ['start' => '2026-11-30', 'end' => '2026-11-01']))
        ->assertUnprocessable()->assertJsonValidationErrors('end');
});

test('only administrators can open the regional tourist arrival section', function () {
    $url = route('admin.tourist-arrivals.index');
    $this->get($url)->assertRedirect(route('login'));
    catalogActAs(tenantMember())->getJson($url)->assertForbidden();
    catalogActAs(tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise'])))
        ->getJson($url)->assertForbidden();
    catalogActAs(OrganizationMembership::factory()->regionalAdmin()->create())->getJson($url)->assertForbidden();
    catalogActAs(platformMember())->get($url)->assertOk();
});

test('readiness checks the last 36 completed months of scoped verified LGU totals by metric', function () {
    arrivalSetup();
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $province = Province::factory()->for($region)->create();
    $lgu = Lgu::factory()->for($province)->create(['name' => 'A Pilot LGU']);
    $empty = Lgu::factory()->for($province)->create(['name' => 'B Other LGU']);
    $office = tenantMember('lgu_admin', Organization::factory()->for($lgu)->create());
    $admin = OrganizationMembership::factory()->regionalAdmin($region)->create();
    $source = arrivalSource($office);
    $changed = arrivalSource($office, ['protocol_hash' => str_repeat('b', 64)]);
    arrivalReported($office, overrides: ['value' => 0], source: $source);
    arrivalReported($office, overrides: ['period_start' => '2026-02-01', 'period_end' => '2026-02-28'], source: $changed);
    arrivalReported($office, 'tickets', ['period_start' => '2026-03-01', 'period_end' => '2026-03-31'], $source);
    arrivalReported($office, overrides: ['period_start' => '2026-04-01', 'period_end' => '2026-04-30', 'visitor_origin' => 'domestic'], source: $source);
    arrivalReported($office, overrides: ['period_start' => '2026-11-01', 'period_end' => '2026-11-30'], source: $source);
    arrivalReported(tenantMember());

    $url = route('admin.tourist-arrivals.readiness');
    catalogActAs($office)->getJson($url)->assertForbidden();
    catalogActAs(platformMember())->getJson($url)->assertForbidden();
    catalogActAs($admin)->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/arrival-readiness')->where('metric', 'visits')
        ->where('startMonth', '2023-11')->where('endMonth', '2026-10')
        ->where('requiredMonths', 36)
        ->has('lgus', 2)->where('lgus.0.id', $lgu->id)
        ->where('lgus.0.latestMonth', '2026-02')->where('lgus.0.verifiedMonths', 2)
        ->where('lgus.0.methodChanged', true)->has('lgus.0.missingMonths', 34)->where('lgus.0.status', 'needs_review')
        ->where('lgus.1.id', $empty->id)->where('lgus.1.latestMonth', null)
        ->has('lgus.1.missingMonths', 36)->where('lgus.1.status', 'insufficient_history'));
    $this->get(route('admin.tourist-arrivals.readiness', ['metric' => 'tickets']))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lgus.0.verifiedMonths', 1)->where('lgus.0.latestMonth', '2026-03'));
});

test('pilot readiness requires exactly one verified complete report for each of the 36 months', function () {
    arrivalSetup();
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $province = Province::factory()->for($region)->create();
    $lgu = Lgu::factory()->for($province)->create(['name' => 'A Pilot LGU']);
    $unavailableLgu = Lgu::factory()->for($province)->create(['name' => 'B Unavailable LGU']);
    Organization::factory()->for($unavailableLgu)->create(['is_active' => false]);
    $office = tenantMember('lgu_admin', Organization::factory()->for($lgu)->create());
    $admin = OrganizationMembership::factory()->regionalAdmin($region)->create();
    $source = arrivalSource($office);
    $start = CarbonImmutable::parse('2023-11-01');
    foreach (range(0, 35) as $offset) {
        $month = $start->addMonths($offset);
        arrivalReported($office, overrides: [
            'period_start' => $month->toDateString(),
            'period_end' => $month->endOfMonth()->toDateString(),
            'value' => $offset === 24 ? 36 : $offset,
            'reviewed_at' => $offset === 12 ? now() : $month->addMonth()->addDays(2),
        ], source: $source);
    }

    $url = route('admin.tourist-arrivals.readiness');
    $runUrl = route('admin.tourist-arrivals.readiness', ['metric' => 'visits', 'pilot_lgu' => $lgu->id]);
    catalogActAs($office)->getJson($runUrl)->assertForbidden();
    catalogActAs($admin)->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lgus.0.status', 'ready')->where('lgus.0.verifiedMonths', 36)->where('pilot', null));

    $this->get($runUrl)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('pilot.lgu', $lgu->name)->where('pilot.metric', 'Visits')->where('pilot.unit', 'visits')
        ->where('pilot.mae', 12)->where('pilot.retrospectiveMae', 13)->where('pilot.availableAtCutoffCount', 11)
        ->where('pilot.nextMonth', '2026-11')->where('pilot.nextPrediction', 36)
        ->has('pilot.months', 12)->where('pilot.months.0', [
            'month' => '2025-11', 'actual' => 36, 'predicted' => 12, 'error' => 24, 'availableAtCutoff' => false,
        ])->where('pilot.months.11.month', '2026-10')->has('pilot.comparison.months', 0)
        ->where('pilot.comparison.withAccommodationMae', null));

    $establishment = Organization::factory()->for($lgu)->create(['type' => 'enterprise']);
    $batch = fn (string $kind) => AccommodationHistoryBatch::create([
        'organization_id' => $office->organization_id, 'establishment_id' => $establishment->id,
        'kind' => $kind, 'status' => 'verified', 'reviewed_at' => now(),
    ]);
    $inventory = $batch('inventory');
    DB::table('accommodation_history_records')->insert([
        'batch_id' => $inventory->id, 'period_start' => '2023-11-01', 'period_end' => '2026-10-31',
        'room_type' => 'Standard', 'room_count' => 10, 'max_guests_per_room' => 2,
        'report_available_on' => '2023-11-01', 'historical_verified_on' => '2023-11-02', 'source_reference' => 'Synthetic inventory',
    ]);
    $occupancy = $batch('occupancy');
    foreach (range(10, 33) as $offset) {
        $month = $start->addMonths($offset);
        $available = $offset === 33 ? '2026-10-02' : $month->addMonth()->addDays(2)->toDateString();
        DB::table('accommodation_history_records')->insert([
            'batch_id' => $occupancy->id, 'period_start' => $month->toDateString(), 'period_end' => $month->endOfMonth()->toDateString(),
            'occupied_room_nights' => 100 + $offset, 'available_room_nights' => 250,
            'report_available_on' => $available, 'historical_verified_on' => $available, 'source_reference' => 'Synthetic occupancy',
        ]);
    }
    $this->get($runUrl)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('pilot.comparison.months', 10)
        ->where('pilot.comparison.months.0.month', '2025-12')
        ->where('pilot.comparison.months.9.month', '2026-09')
        ->where('pilot.comparison.seasonalMae', 12)
        ->where('pilot.comparison.arrivalsOnlyMae', 0)
        ->where('pilot.comparison.withAccommodationMae', 0));

    $this->get(route('admin.tourist-arrivals.readiness', ['metric' => 'tickets', 'pilot_lgu' => $lgu->id]))
        ->assertOk()->assertInertia(fn (Assert $page) => $page->where('pilot', null)->where('pilotUnavailable', true));
    $this->get(route('admin.tourist-arrivals.readiness', ['pilot_lgu' => $unavailableLgu->id]))->assertNotFound();
    $this->getJson(route('admin.tourist-arrivals.readiness', ['pilot_lgu' => 'invalid']))
        ->assertUnprocessable()->assertJsonValidationErrors('pilot_lgu');

    $readiness = app(ArrivalReadiness::class);
    $targeted = $readiness->report('visits', $lgu->id)['lgus'];
    expect($targeted)->toHaveCount(1)
        ->and($targeted[0]['status'])->toBe('ready');
    expect(fn () => $readiness->report('visits', $unavailableLgu->id))->toThrow(NotFoundHttpException::class);

    $duplicate = arrivalReported($office, source: $source);
    $this->get($runUrl)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lgus.0.status', 'needs_review')->where('lgus.0.overlappingMonths', ['2026-01'])
        ->where('pilot', null)->where('pilotUnavailable', true));

    $duplicate->update(['status' => 'voided']);
    ArrivalObservation::query()->where('lgu_id', $lgu->id)->where('period_start', '2026-01-01')
        ->where('status', 'verified')->update(['period_end' => '2026-01-30']);
    $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lgus.0.status', 'insufficient_history')->where('lgus.0.missingMonths', ['2026-01']));
});
