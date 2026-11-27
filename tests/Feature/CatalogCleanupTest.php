<?php

use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use Illuminate\Support\Facades\Storage;

test('archived photo cleanup supports dry run and never removes an active tenant photo', function () {
    Storage::fake('catalog');
    $archived = CatalogListing::factory()->create();
    $active = CatalogListing::factory()->create();
    $archivedPhoto = CatalogMedia::factory()->create(['listing_id' => $archived->id]);
    $activePhoto = CatalogMedia::factory()->create(['listing_id' => $active->id]);
    Storage::disk('catalog')->put($archivedPhoto->path, 'Synthetic archived photo');
    Storage::disk('catalog')->put($activePhoto->path, 'Synthetic active photo');
    $archived->delete();
    $this->artisan('nir:purge-catalog-media', ['--dry-run' => true])->assertSuccessful();
    Storage::disk('catalog')->assertExists($archivedPhoto->path);
    $this->artisan('nir:purge-catalog-media')->assertSuccessful();
    Storage::disk('catalog')->assertMissing($archivedPhoto->path);
    Storage::disk('catalog')->assertExists($activePhoto->path);
    $this->artisan('nir:purge-catalog-media')->assertSuccessful();
});
