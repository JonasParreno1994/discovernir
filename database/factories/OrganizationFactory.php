<?php

namespace Database\Factories;

use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\Province;
use App\Models\Region;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Organization> */
class OrganizationFactory extends Factory
{
    public function regional(?Region $region = null): static
    {
        return $this->state(fn () => ['type' => OrganizationType::Region, 'lgu_id' => null, 'province_id' => null, 'region_id' => $region === null ? Region::factory() : $region->id]);
    }

    public function provincial(?Province $province = null): static
    {
        return $this->state(fn () => ['type' => OrganizationType::Province, 'lgu_id' => null, 'region_id' => null, 'province_id' => $province === null ? Province::factory() : $province->id]);
    }

    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['name' => 'Synthetic office '.fake()->word(), 'type' => OrganizationType::Lgu, 'lgu_id' => Lgu::factory(), 'verification_status' => VerificationStatus::Verified, 'is_active' => true];
    }
}
