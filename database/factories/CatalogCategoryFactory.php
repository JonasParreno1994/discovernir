<?php

namespace Database\Factories;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<CatalogCategory> */
class CatalogCategoryFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['kind' => CatalogKind::Attraction, 'name' => 'Synthetic category '.fake()->unique()->word(), 'slug' => 'synthetic-'.fake()->unique()->uuid(), 'is_active' => true];
    }
}
