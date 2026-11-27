<?php

namespace Database\Factories;

use App\Models\MetricDefinition;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<MetricDefinition> */
class MetricDefinitionFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['code' => 'synthetic_'.fake()->unique()->bothify('????????'), 'version' => 1, 'name' => 'Synthetic visits', 'unit' => 'visits', 'aggregation_rule' => 'additive_events', 'definition' => 'Synthetic visit event definition for isolated tests.', 'reporting_units' => ['lgu', 'attraction']];
    }
}
