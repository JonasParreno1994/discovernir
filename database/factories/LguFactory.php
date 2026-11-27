<?php

namespace Database\Factories;

use App\Enums\LguClassification;
use App\Models\GeographyImport;
use App\Models\Lgu;
use App\Models\Province;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Lgu> */
class LguFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['psgc_code' => fake()->unique()->numerify('99########'), 'name' => 'Synthetic LGU '.fake()->word(), 'province_id' => Province::factory(), 'classification' => LguClassification::Municipality, 'independent_admin_status' => false, 'geography_import_id' => GeographyImport::factory()];
    }
}
