<?php

namespace Database\Factories;

use App\Models\Lgu;
use App\Models\LguApplication;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<LguApplication> */
class LguApplicationFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'lgu_id' => Lgu::factory(),
            'submission_email' => fn (array $attributes) => User::query()->whereKey($attributes['user_id'])->firstOrFail()->email,
            'designation' => 'Synthetic tourism officer', 'office_phone' => '000-000-0000',
            'statement' => 'Synthetic office application for an isolated automated test.', 'status' => 'pending'];
    }
}
