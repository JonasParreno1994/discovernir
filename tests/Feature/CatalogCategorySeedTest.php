<?php

use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use Database\Seeders\CatalogCategorySeeder;

test('generic category reference seeding is repeatable and preserves existing names and activation', function () {
    CatalogCategory::query()->create(['kind' => 'attraction', 'slug' => 'natural-attraction', 'name' => 'Existing reviewed category', 'is_active' => false]);
    $this->seed(CatalogCategorySeeder::class);
    $this->seed(CatalogCategorySeeder::class);
    expect(CatalogCategory::query()->count())->toBe(8)->and(CatalogListing::query()->count())->toBe(0);
    $this->assertDatabaseHas('catalog_categories', ['kind' => 'attraction', 'slug' => 'natural-attraction', 'name' => 'Existing reviewed category', 'is_active' => false]);
});
