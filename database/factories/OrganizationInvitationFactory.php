<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\OrganizationInvitation;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<OrganizationInvitation> */
class OrganizationInvitationFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['organization_id' => Organization::factory(), 'email' => fake()->unique()->safeEmail(), 'role' => 'lgu_staff', 'token_hash' => hash('sha256', fake()->uuid()), 'expires_at' => now()->addDays(7)];
    }
}
