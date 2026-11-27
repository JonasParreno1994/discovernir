<?php

namespace Database\Factories;

use App\Models\ArrivalObservation;
use App\Models\DataSource;
use App\Models\MetricDefinition;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ArrivalObservation> */
class ArrivalObservationFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'lgu_id' => fn (array $a) => Organization::query()->whereKey($a['organization_id'])->firstOrFail()->lgu_id, 'metric_definition_id' => MetricDefinition::factory(), 'source_id' => fn (array $a) => DataSource::factory()->create(['organization_id' => $a['organization_id']])->id, 'reporting_unit' => 'lgu', 'visitor_origin' => 'all', 'period_start' => '2026-01-01', 'period_end' => '2026-01-31', 'grain' => 'monthly', 'value' => 100, 'status' => 'draft', 'created_by' => User::factory()];
    }
}
