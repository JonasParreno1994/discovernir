<?php

namespace Database\Factories;

use App\Models\GeographyImport;
use App\Models\Region;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Region> */
class RegionFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['psgc_code' => fake()->unique()->numerify('99########'), 'name' => 'Synthetic region '.fake()->word(), 'geography_import_id' => GeographyImport::factory()];
    }
}
