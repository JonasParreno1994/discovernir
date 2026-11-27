<?php

namespace Database\Factories;

use App\Models\GeographyImport;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<GeographyImport> */
class GeographyImportFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['release_date' => fake()->unique()->date(), 'source_url' => 'https://psa.gov.ph/synthetic-test-fixture', 'checksum' => str_repeat('a', 64), 'row_counts' => [], 'is_fixture' => true, 'imported_at' => now()];
    }
}
