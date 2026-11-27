<?php

namespace Database\Factories;

use App\Models\GeographyImport;
use App\Models\Province;
use App\Models\Region;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Province> */
class ProvinceFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['psgc_code' => fake()->unique()->numerify('99########'), 'name' => 'Synthetic province '.fake()->word(), 'region_id' => Region::factory(), 'geography_import_id' => GeographyImport::factory()];
    }
}
