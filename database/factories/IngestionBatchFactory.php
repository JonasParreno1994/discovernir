<?php

namespace Database\Factories;

use App\Models\DataSource;
use App\Models\IngestionBatch;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<IngestionBatch> */
class IngestionBatchFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'source_id' => fn (array $a) => DataSource::factory()->create(['organization_id' => $a['organization_id']])->id, 'file_hash' => hash('sha256', fake()->uuid()), 'rows' => [], 'created_by' => User::factory()];
    }
}
