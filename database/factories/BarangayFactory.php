<?php

namespace Database\Factories;

use App\Models\Barangay;
use App\Models\GeographyImport;
use App\Models\Lgu;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Barangay> */
class BarangayFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['psgc_code' => fake()->unique()->numerify('99########'), 'name' => 'Synthetic barangay '.fake()->word(), 'lgu_id' => Lgu::factory(), 'geography_import_id' => GeographyImport::factory()];
    }
}
