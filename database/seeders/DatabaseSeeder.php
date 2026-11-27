<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([MetricDefinitionSeeder::class, CatalogCategorySeeder::class]);

        if (filled(config('nir.administrator.email'))) {
            $this->call(AdministratorSeeder::class);
        }

        // Import a reviewed official release with nir:import-psgc.
        // No default passwords or fictional government agencies are seeded.
    }
}
