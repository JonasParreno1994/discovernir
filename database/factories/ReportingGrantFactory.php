<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\Region;
use App\Models\ReportingGrant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ReportingGrant> */
class ReportingGrantFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'lgu_id' => fn (array $a) => Organization::query()->whereKey($a['organization_id'])->firstOrFail()->lgu_id, 'grantee_id' => Organization::factory()->state(['type' => 'region', 'lgu_id' => null, 'region_id' => Region::factory()]), 'created_by' => User::factory(), 'authority_reference' => 'Synthetic written sharing authority for isolated tests.', 'expires_at' => now()->addMonth()];
    }
}
