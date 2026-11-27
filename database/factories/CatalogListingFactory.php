<?php

namespace Database\Factories;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<CatalogListing> */
class CatalogListingFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'lgu_id' => fn (array $attributes) => Organization::query()->whereKey($attributes['organization_id'])->firstOrFail()->lgu_id,
            'kind' => fn (array $attributes) => Organization::query()->whereKey($attributes['organization_id'])->firstOrFail()->type->value === 'enterprise' ? CatalogKind::Enterprise : CatalogKind::Attraction,
            'slug' => 'synthetic-'.Str::uuid(), 'normalized_name' => 'synthetic listing '.Str::uuid()];
    }

    public function configure(): static
    {
        return $this->afterCreating(function (CatalogListing $listing) {
            $title = 'Synthetic listing '.Str::uuid();
            $category = CatalogCategory::factory()->create(['kind' => $listing->kind]);
            $revision = $listing->revisions()->create(['version' => 1, 'normalized_title' => hash('sha256', mb_strtolower($title)), 'status' => 'draft', 'title' => $title, 'category_id' => $category->id,
                'data' => ['title' => $title, 'category_id' => $category->id,
                    'category' => $category->only(['id', 'name', 'slug']), 'description' => 'Explicitly synthetic catalog description for isolated testing.',
                    'address' => 'Synthetic test address', 'operating_status' => 'open', 'latitude' => null, 'longitude' => null,
                    'facilities' => [], 'services' => [], 'hours' => [], 'rates' => [], 'media_ids' => [],
                    'source_name' => 'Synthetic fixture', 'source_date' => now()->toDateString()],
                'registration_reference' => $listing->kind === CatalogKind::Enterprise ? 'Synthetic reference' : null]);
            $listing->update(['latest_revision_id' => $revision->id, 'normalized_name' => hash('sha256', mb_strtolower($title))]);
        });
    }
}
