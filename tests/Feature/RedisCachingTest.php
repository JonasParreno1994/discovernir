<?php

use App\Models\LandingPageSetting;
use App\Models\Lgu;
use App\Models\Province;
use App\Models\Region;
use App\Services\LandingPageDisplay;
use App\Services\LguApplications;
use App\Services\LguMapLocations;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

test('display settings are served from the cache and refreshed when the settings are saved', function () {
    $siteName = fn () => app(LandingPageDisplay::class)->settings()['content']['site_name'];
    expect($siteName())->toBe(config('landing-page.site_name'));

    // A write that bypasses the model proves reads come from the cache.
    DB::table('landing_page_settings')->update(['content' => json_encode(['site_name' => 'Bypassed'])]);
    expect($siteName())->toBe(config('landing-page.site_name'));

    $setting = LandingPageSetting::query()->findOrFail(LandingPageSetting::SINGLETON_ID);
    $setting->content = ['site_name' => 'Saved name'];
    $setting->save();
    expect($siteName())->toBe('Saved name')
        ->and(app(LandingPageDisplay::class)->logoUrl())->toBeNull();
});

test('the province and LGU lists are cached and refreshed when geography changes', function () {
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $province = Province::factory()->for($region)->create(['name' => 'Negros Oriental']);
    Lgu::factory()->for($province)->create(['name' => 'Dumaguete City']);
    $names = fn () => app(LguApplications::class)->geography()['lgus']->pluck('name')->all();

    expect($names())->toBe(['Dumaguete City']);
    $geography = app(LguApplications::class)->geography();
    expect($geography['lgus']->first())->toBeInstanceOf(Lgu::class)
        ->and($geography['lgus']->modelKeys())->toBe([Lgu::query()->sole()->id])
        ->and($geography['provinces']->first()->name)->toBe('Negros Oriental');

    DB::table('lgus')->update(['name' => 'Bypassed']);
    expect($names())->toBe(['Dumaguete City']);

    Lgu::factory()->for($province)->create(['name' => 'Bais City']);
    expect($names())->toBe(['Bais City', 'Bypassed']);
});

test('LGU map outlines are read from the boundary file once and then served from the cache', function () {
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $boundaries = json_decode((string) file_get_contents(database_path('data/geography/nir-lgu-boundaries.json')), true);
    $code = (string) array_key_first($boundaries);
    $lgu = Lgu::factory()->for(Province::factory()->for($region))->create(['psgc_code' => $code]);

    expect(LguMapLocations::forLgu($lgu)['boundary'])->toBe($boundaries[$code]);
    $key = 'nir:lgu-boundary:'.filemtime(database_path('data/geography/nir-lgu-boundaries.json')).':'.$code;
    expect(Cache::get($key))->toBe(['boundary' => $boundaries[$code]]);

    $missing = Lgu::factory()->for(Province::factory()->for($region))->create(['psgc_code' => '1899999999']);
    expect(LguMapLocations::forLgu($missing)['boundary'])->toBeNull();
});
