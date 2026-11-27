<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

it('boots against the isolated PostgreSQL test database', function () {
    expect(app()->environment())->toBe('testing')
        ->and(DB::connection()->getDriverName())->toBe('pgsql')
        ->and(DB::connection()->getDatabaseName())->toBe('discovernir_test')
        ->and(DB::selectOne('select 1 as healthy')->healthy)->toBe(1);
});

it('refuses the application database before test database refreshes', function () {
    expect(fn () => TestCase::requireIsolatedDatabase('pgsql', 'discovernir', 'testing'))
        ->toThrow(LogicException::class);
});

it('serves the application health endpoint', function () {
    $this->getJson('/up')->assertOk()->assertExactJson(['status' => 'up']);
});

it('excludes account secrets from shared Inertia props', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('dashboard'))->assertInertia(
        fn (AssertableInertia $page) => $page->component('dashboard')
            ->where('auth.user.id', $user->id)
            ->missing('auth.user.password')
            ->missing('auth.user.remember_token')
            ->missing('auth.user.two_factor_secret')
            ->missing('auth.user.two_factor_recovery_codes'),
    );
});
