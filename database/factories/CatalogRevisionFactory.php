<?php

namespace Database\Factories;

use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\CatalogRevision;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<CatalogRevision> */
class CatalogRevisionFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['listing_id' => CatalogListing::factory(),
            'version' => fn (array $attributes) => ((int) CatalogRevision::query()->where('listing_id', $attributes['listing_id'])->max('version')) + 1,
            'normalized_title' => hash('sha256', 'synthetic revision'), 'status' => 'draft', 'title' => 'Synthetic revision', 'category_id' => CatalogCategory::factory(),
            'data' => ['description' => 'Synthetic test revision, never official content.', 'media_ids' => []]];
    }
}
