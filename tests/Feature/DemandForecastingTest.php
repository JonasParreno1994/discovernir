<?php

use App\Models\DemandForecastRun;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Services\LguApplications;
use App\Services\MonthlyWeatherArchive;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

function demandForecastFixture(): array
{
    arrivalSetup();
    test()->travelTo(CarbonImmutable::parse('2026-12-02 12:00', 'Asia/Manila'));
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $lgu = Lgu::factory()->for(Province::factory()->for($region))->create();

    return [
        tenantMember('lgu_admin', Organization::factory()->for($lgu)->create()),
        OrganizationMembership::factory()->regionalAdmin($region)->create(),
        $lgu,
    ];
}

function weatherUpload(int $lguId, array $rows): array
{
    return [
        'lgu_id' => $lguId,
        'archive_confirmed' => '1',
        'weather_file' => UploadedFile::fake()->createWithContent('weather.csv', implode(',', MonthlyWeatherArchive::HEADER)."\n".implode("\n", $rows)."\n"),
    ];
}

test('weather imports are scoped and atomic and preserve the archive version known at each cutoff', function () {
    [$office, $admin, $lgu] = demandForecastFixture();
    $url = route('admin.tourist-arrivals.weather.store');
    $observation = 'observation,Fixture Weather,OBS-09,2026-09-01,2026-09-30,2026-10-02T09:00:00+08:00,2026-10-02T10:00:00+08:00,,50,28';
    $forecast = 'forecast,Fixture Weather,FC-11,2026-11-01,2026-11-30,2026-10-31T12:00:00+08:00,2026-10-31T13:00:00+08:00,,100,30';
    $revision = 'forecast,Fixture Weather,FC-11-R1,2026-11-01,2026-11-30,2026-10-31T12:00:00+08:00,2026-11-01T01:00:00+08:00,2026-11-01T00:30:00+08:00,200,25';
    $partial = str_replace('2026-11-30', '2026-11-20', $forecast);

    catalogActAs($office)->postJson($url, weatherUpload($lgu->id, [$forecast]))->assertForbidden();
    $foreign = Lgu::factory()->create();
    Organization::factory()->for($foreign)->create();
    catalogActAs($admin)->postJson($url, weatherUpload($foreign->id, [$forecast]))->assertNotFound();
    $this->postJson($url, weatherUpload($lgu->id, [$observation, $partial]))->assertUnprocessable()
        ->assertJsonValidationErrors('weather_file');
    $this->assertDatabaseCount('monthly_weather_records', 0);

    $this->post($url, weatherUpload($lgu->id, [$observation, $forecast, $revision]))->assertRedirect();
    $this->post($url, weatherUpload($lgu->id, [$forecast, $revision]))->assertRedirect();
    $this->postJson($url, weatherUpload($lgu->id, [str_replace(',100,30', ',101,30', $forecast)]))
        ->assertUnprocessable()->assertJsonValidationErrors('weather_file');
    $this->assertDatabaseCount('monthly_weather_records', 3);

    $cutoff = CarbonImmutable::parse('2026-11-01', 'Asia/Manila');
    $archive = app(MonthlyWeatherArchive::class);
    $history = $archive->history($lgu->id, $cutoff->subMonths(2), $cutoff);
    expect($archive->features($history, $cutoff)['Fixture Weather']['values'])->toBe([50.0, 28.0, 100.0, 30.0])
        ->and($archive->features($history, $cutoff->addHours(2))['Fixture Weather']['values'])->toBe([50.0, 28.0, 200.0, 25.0]);
});

test('the scheduled forecast scores identical eligible months and registers one version and a range for the LGU', function () {
    [$office, $admin, $lgu] = demandForecastFixture();
    $start = CarbonImmutable::parse('2023-12-01', 'Asia/Manila');
    $source = arrivalSource($office, [
        'agency' => 'Tourism Office', 'document_ref' => 'VISITS-1',
        'methodology' => 'Recorded visits.', 'coverage' => 'Complete LGU reporting.',
    ]);
    foreach (range(0, 35) as $offset) {
        $month = $start->addMonths($offset);
        arrivalReported($office, overrides: [
            'period_start' => $month->toDateString(), 'period_end' => $month->endOfMonth()->toDateString(),
            'value' => 100 + $offset, 'reviewed_at' => $month->addMonth()->utc(),
        ], source: $source);
    }

    $weather = [];
    foreach (range(12, 36) as $offset) {
        $target = $start->addMonths($offset);
        $lag = $target->subMonths(2);
        $obsPublished = $lag->addMonth()->addDays(3)->toIso8601String();
        $issued = $target->subDays(3)->toIso8601String();
        $available = ($offset === 25 ? $target->addDay() : $target->subDay())->toIso8601String();
        $weather[] = implode(',', ['observation', 'Fixture Weather', "obs-$offset", $lag->toDateString(), $lag->endOfMonth()->toDateString(), $obsPublished, $obsPublished, '', 30 + $offset, 28]);
        $weather[] = implode(',', ['forecast', 'Fixture Weather', "fc-$offset", $target->toDateString(), $target->endOfMonth()->toDateString(), $issued, $available, '', 50 + $offset, 27]);
    }

    catalogActAs($admin)->post(route('admin.tourist-arrivals.weather.store'), weatherUpload($lgu->id, $weather))->assertRedirect();
    $this->get(route('admin.tourist-arrivals.readiness', ['pilot_lgu' => $lgu->id]))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('pilot.weather.weatherCoveredMonths', 11)
            ->where('pilot.weather.eligibleMonths', 11)
            ->where('pilot.weather.months.0.month', '2025-12')
            ->where('pilot.weather.months.1.month', '2026-02')
            ->where('pilot.weather.seasonal.mae', 12)
            ->where('pilot.weather.arrivalsOnly.rmse', 0)
            ->where('pilot.weather.withWeather.wape', 0));

    $this->artisan('forecast:run')->assertSuccessful();
    $this->artisan('forecast:run')->assertSuccessful();
    $run = DemandForecastRun::query()->sole();
    expect($run->result['seasonal'])->toBe(124)
        ->and($run->result['withWeather'])->toBe(136)
        ->and($run->result['uncertainty'])->toBe(['level' => 80, 'lower' => 112, 'upper' => 136, 'sampleCount' => 12]);
    $this->assertDatabaseCount('demand_forecast_runs', 1);
    foreach (['arrivalsOnly', 'withWeather'] as $candidate) {
        $evidence = $run->result['explanations'][$candidate];
        expect($evidence['neighbors'])->toHaveCount(3)
            ->and($evidence['prediction'])->toBe($run->result[$candidate])
            ->and(max(0, (int) round($evidence['baseline'] + array_sum(array_column($evidence['neighbors'], 'residual')) / 3)))
            ->toBe($run->result[$candidate]);
    }
    $this->get(route('admin.tourist-arrivals.readiness', ['pilot_lgu' => $lgu->id]))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('forecastRuns.0.month', '2026-12')
            ->where('forecastRuns.0.weatherSource', 'Fixture Weather')
            ->where('forecastRuns.0.sourceMonth', '2025-12')
            ->has('forecastRuns.0.explanations.withWeather.neighbors', 3));
    $provinceUrl = route('dashboard', ['forecast_lgu' => $lgu->id]);
    catalogActAs(OrganizationMembership::factory()->provincialAdmin($lgu->province)->create())->get($provinceUrl)->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('provincialOverview.forecast.lgu', $lgu->name)
            ->where('provincialOverview.forecast.runs.0.explanations.withWeather.prediction', 136));
    catalogActAs(OrganizationMembership::factory()->provincialAdmin()->create())->get($provinceUrl)->assertNotFound();
    catalogActAs($office)->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('lguOverview.visitForecast.uncertainty.lower', 112));

    DB::table('arrival_observations')->where('lgu_id', $lgu->id)->where('period_start', '2025-12-01')->update(['value' => 125]);
    $this->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('lguOverview.visitForecast.uncertainty', null));

    $source->update(['document_ref' => 'MOCK-VISITS-1']);
    $this->artisan('forecast:run')->assertSuccessful();
    $this->assertDatabaseHas('demand_forecast_runs', ['status' => 'test_data_only']);
    $this->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('lguOverview.visitForecast.testData', true));
});
