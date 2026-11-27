<?php

namespace Database\Factories;

use App\Models\DataSource;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<DataSource> */
class DataSourceFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'agency' => 'Synthetic source office', 'source_type' => 'administrative_register', 'document_ref' => 'SYNTHETIC-REF-'.fake()->uuid(), 'collected_at' => now()->toDateString(), 'authority_status' => 'official_document', 'methodology' => 'Synthetic count of recorded tourism events.', 'coverage' => 'Synthetic complete LGU reporting frame.', 'deduplication_method' => 'Synthetic stable identifiers deduplicated throughout the reporting period.', 'protocol_hash' => hash('sha256', 'synthetic-comparable-protocol'), 'created_by' => User::factory()];
    }
}
