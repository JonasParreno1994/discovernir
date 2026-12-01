<?php

use App\Models\Organization;
use App\Models\TouristVisit;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

test('LGU visit forecasts roll over to the new calendar year and use verified reports from their own office', function () {
    arrivalSetup();
    $office = tenantMember();
    $other = tenantMember();
    $report = fn (string $start, string $end, int $value) => [
        'period_start' => $start, 'period_end' => $end, 'value' => $value,
    ];
    arrivalReported($office, overrides: $report('2025-12-01', '2025-12-31', 2889));
    arrivalReported($office, overrides: $report('2026-01-01', '2026-01-31', 1234));
    arrivalReported($other, overrides: $report('2026-02-01', '2026-02-28', 9999));

    $this->travelTo(CarbonImmutable::parse('2026-12-01 12:00', 'Asia/Manila'));
    catalogActAs($office)->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('lguOverview.visitForecast.year', 2026)->has('lguOverview.visitForecast.months', 12)
            ->where('lguOverview.visitForecast.months.0', ['month' => '2026-01', 'actual' => 1234, 'forecast' => null])
            ->where('lguOverview.visitForecast.months.11', ['month' => '2026-12', 'actual' => null, 'forecast' => 2889]));

    $this->travelTo(CarbonImmutable::parse('2027-01-01 00:00', 'Asia/Manila'));
    $this->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lguOverview.visitForecast.year', 2027)->has('lguOverview.visitForecast.months', 12)
        ->where('lguOverview.visitForecast.months.0', ['month' => '2027-01', 'actual' => null, 'forecast' => 1234])
        ->where('lguOverview.visitForecast.months.1', ['month' => '2027-02', 'actual' => null, 'forecast' => null])
        ->where('lguOverview.visitForecast.months.11.month', '2027-12'));
});

test('LGU members see per-enterprise party and guest counts within their LGU and date range', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $lgu = $admin->organization->lgu;
    $resort = Organization::factory()->for($lgu)->create(['type' => 'enterprise', 'name' => 'A Beach Resort']);
    $hotel = Organization::factory()->for($lgu)->create(['type' => 'enterprise', 'name' => 'B Hotel', 'is_active' => false]);
    $empty = Organization::factory()->for($lgu)->create(['type' => 'enterprise', 'name' => 'C Guesthouse']);
    $outside = Organization::factory()->create(['type' => 'enterprise', 'name' => 'Outside Resort']);
    $tourist = User::factory()->create()->touristProfile()->create();

    foreach ([
        [$resort, '2026-11-01', 4, 'overnight'],
        [$resort, '2026-10-31', 7, 'overnight'],
        [$resort, '2026-11-30', 2, 'day_tour'],
        [$hotel, '2026-11-30', 3, null],
        [$resort, '2026-12-01', 5, 'day_tour'],
        [$outside, '2026-11-01', 18, 'overnight'],
        [$admin->organization, '2026-11-01', 9, 'day_tour'],
    ] as [$enterprise, $date, $size, $type]) {
        TouristVisit::query()->create([
            'organization_id' => $enterprise->id,
            'tourist_profile_id' => $tourist->id,
            'origin' => ['type' => 'domestic'],
            'visit_date' => $date,
            'visited_at' => $date.' 10:00:00',
            'party_size' => $size,
            'visit_type' => $type,
            'guest_name' => 'Private tourist name',
        ]);
    }

    $url = route('lgu-enterprise-arrivals.index', ['start' => '2026-11-01', 'end' => '2026-11-30', 'lgu_id' => $outside->lgu_id]);
    catalogActAs($staff)->withSession(['tourism_portal' => 'lgu'])->get($url)
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('arrivals/enterprises')->where('lgu', $lgu->name)
        ->where('tenancy.canViewEnterpriseArrivals', true)
        ->where('enterprises', [
            ['id' => $resort->id, 'name' => $resort->name, 'arrivals' => 6, 'checkIns' => 2, 'overnightGuests' => 4, 'dayTourGuests' => 2],
            ['id' => $hotel->id, 'name' => $hotel->name, 'arrivals' => 3, 'checkIns' => 1, 'overnightGuests' => 0, 'dayTourGuests' => 0],
            ['id' => $empty->id, 'name' => $empty->name, 'arrivals' => 0, 'checkIns' => 0, 'overnightGuests' => 0, 'dayTourGuests' => 0],
        ])->where('totals', ['arrivals' => 9, 'checkIns' => 3, 'overnightGuests' => 4, 'dayTourGuests' => 2]))
        ->assertDontSee('Private tourist name')->assertDontSee('Outside Resort');
    catalogActAs($admin)->get($url)->assertOk();
    $this->travelTo(Carbon::parse('2026-11-30 12:00:00', 'Asia/Manila'));
    $this->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('lguOverview.id', $lgu->id)->where('lguOverview.month', 'November 2026')
        ->where('lguOverview.arrivals', 9)->where('lguOverview.enterprises', 2)
        ->where('lguOverview.arrivalTrend', [
            ['month' => 'Jun 2026', 'arrivals' => 0],
            ['month' => 'Jul 2026', 'arrivals' => 0],
            ['month' => 'Aug 2026', 'arrivals' => 0],
            ['month' => 'Sep 2026', 'arrivals' => 0],
            ['month' => 'Oct 2026', 'arrivals' => 7],
            ['month' => 'Nov 2026', 'arrivals' => 9],
        ])
        ->where('lguOverview.attractions', 0));
});

test('the enterprise arrival report requires LGU membership and a valid date range', function () {
    $url = route('lgu-enterprise-arrivals.index');
    $this->get($url)->assertRedirect(route('login'));
    catalogActAs(tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise'])))
        ->getJson($url)->assertForbidden();
    catalogActAs(platformMember())->getJson($url)->assertForbidden();
    catalogActAs(tenantMember())->getJson(route('lgu-enterprise-arrivals.index', ['start' => '2026-11-30', 'end' => '2026-11-01']))
        ->assertUnprocessable()->assertJsonValidationErrors('end');
});
