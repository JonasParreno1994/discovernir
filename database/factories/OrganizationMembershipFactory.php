<?php

namespace Database\Factories;

use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<OrganizationMembership> */
class OrganizationMembershipFactory extends Factory
{
    public function regionalAdmin(?Region $region = null): static
    {
        return $this->state(fn () => ['role' => MembershipRole::RegionalAdmin, 'organization_id' => Organization::factory()->regional($region), 'lgu_id' => null]);
    }

    public function provincialAdmin(?Province $province = null): static
    {
        return $this->state(fn () => ['role' => MembershipRole::ProvincialAdmin, 'organization_id' => Organization::factory()->provincial($province), 'lgu_id' => null]);
    }

    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'user_id' => User::factory(), 'role' => MembershipRole::LguAdmin, 'status' => MembershipStatus::Approved, 'approved_at' => now()];
    }
}
