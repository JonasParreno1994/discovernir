<?php

namespace App\Services;

use App\Models\MetricDefinition;

class ArrivalDictionary
{
    public function seed(): void
    {
        foreach ($this->definitions() as $definition) {
            // Never rewrite a version that could already be referenced by observations.
            MetricDefinition::query()->firstOrCreate(['code' => $definition['code'], 'version' => 1], $definition);
        }
    }

    /** @return list<array<string,mixed>> */
    public function definitions(): array
    {
        return [
            ['code' => 'unique_visitors', 'name' => 'Unique visitors', 'unit' => 'unique_visitors', 'aggregation_rule' => 'non_additive',
                'definition' => 'Distinct people within the reporting entity, origin and entire period, using the documented deduplication method. Never add across periods or entities without person-level deduplication.',
                'reporting_units' => ['lgu', 'attraction', 'enterprise']],
            ['code' => 'visits', 'name' => 'Visits', 'unit' => 'visits', 'aggregation_rule' => 'additive_events',
                'definition' => 'Recorded visit events to the reporting entity during the period. Repeat visits count again. This does not measure unique people.',
                'reporting_units' => ['lgu', 'attraction']],
            ['code' => 'accommodation_checkins', 'name' => 'Accommodation check-ins', 'unit' => 'accommodation_checkins', 'aggregation_rule' => 'additive_events',
                'definition' => 'Person check-in events, not rooms, bookings, nights or unique tourists. Repeat check-ins count again. LGU figures cover only the documented accommodation reporting frame.',
                'reporting_units' => ['lgu', 'enterprise']],
            ['code' => 'overnight_guests', 'name' => 'Overnight guests', 'unit' => 'overnight_guests', 'aggregation_rule' => 'non_additive',
                'definition' => 'Distinct people with at least one overnight stay within the reporting entity and period. Deduplicate throughout the period. Not guest-nights or check-ins; never sum across periods or entities.',
                'reporting_units' => ['lgu', 'enterprise']],
            ['code' => 'tickets', 'name' => 'Tickets', 'unit' => 'tickets', 'aggregation_rule' => 'additive_events',
                'definition' => 'Admission ticket units issued for the reporting entity in the period under the documented ticketing policy. Exclude voided tickets. Tickets do not establish visits or unique visitors.',
                'reporting_units' => ['lgu', 'attraction', 'enterprise']],
        ];
    }
}
