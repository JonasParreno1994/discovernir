<?php

use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Models\TouristVisit;
use App\Models\User;
use App\Services\LguApplications;
use Inertia\Testing\AssertableInertia as Assert;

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
        ->has('lgus', 2)->where('lgus.0.id', $lgu->id)
        ->where('lgus.0.latestMonth', '2026-02')->where('lgus.0.verifiedMonths', 2)
        ->where('lgus.0.methodChanged', true)->has('lgus.0.missingMonths', 34)
        ->where('lgus.1.id', $empty->id)->where('lgus.1.latestMonth', null)
        ->has('lgus.1.missingMonths', 36));
    $this->get(route('admin.tourist-arrivals.readiness', ['metric' => 'tickets']))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lgus.0.verifiedMonths', 1)->where('lgus.0.latestMonth', '2026-03'));
});
