<?php

use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\Audit;
use Database\Seeders\AdministratorSeeder;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Mockery\MockInterface;

beforeEach(function () {
    config(['nir.administrator' => [
        'email' => 'Synthetic-Admin@example.test',
        'name' => 'Synthetic administrator',
        'password' => 'Synthetic!Password123',
    ]]);
});

test('administrator seeding creates a verified account and an audited approved platform membership', function () {
    $this->seed(AdministratorSeeder::class);

    $user = User::query()->sole();
    $membership = OrganizationMembership::query()->sole();
    expect($user->email)->toBe('synthetic-admin@example.test')
        ->and(Hash::check('Synthetic!Password123', $user->password))->toBeTrue()
        ->and($user->hasVerifiedEmail())->toBeTrue()
        ->and($user->two_factor_secret)->toBeNull()
        ->and($membership->role)->toBe(MembershipRole::PlatformAdmin)
        ->and($membership->status)->toBe(MembershipStatus::Approved)
        ->and($membership->lgu_id)->toBeNull();
    $this->assertDatabaseHas('organizations', ['id' => $membership->organization_id, 'type' => 'platform', 'is_active' => true, 'verification_status' => 'verified']);
    $this->assertDatabaseHas('audit_logs', ['actor_id' => $user->id, 'action' => 'administrator.bootstrapped', 'subject_id' => $membership->id]);
    expect(AuditLog::query()->sole()->metadata)->toBe([]);
    $this->actingAs($user)->withSession(['active_membership_id' => $membership->id])->get(route('admin.accounts.index'))->assertOk();
});

test('repeated administrator seeding preserves credentials MFA names and approval history', function () {
    $user = User::factory()->withTwoFactor()->create(['email' => 'synthetic-admin@example.test']);
    $attributes = $user->getRawOriginal();
    config(['nir.administrator.name' => null, 'nir.administrator.password' => null]);
    $this->seed(AdministratorSeeder::class);
    $membership = OrganizationMembership::query()->sole()->getRawOriginal();

    $this->travel(1)->hours();
    config(['nir.administrator.name' => 'Replacement name', 'nir.administrator.password' => 'Replacement!Password123']);
    $this->seed(AdministratorSeeder::class);

    $user->refresh();
    foreach (['password', 'name', 'two_factor_secret', 'two_factor_recovery_codes', 'two_factor_confirmed_at', 'email_verified_at', 'remember_token'] as $attribute) {
        expect($user->getRawOriginal($attribute))->toBe($attributes[$attribute]);
    }
    expect(OrganizationMembership::query()->sole()->getRawOriginal())->toBe($membership);
    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseCount('organizations', 1);
    $this->assertDatabaseCount('organization_memberships', 1);
    $this->assertDatabaseCount('audit_logs', 1);
});

test('administrator seeding leaves existing office memberships intact', function () {
    $officeMembership = tenantMember('lgu_staff');
    $before = $officeMembership->fresh()->getRawOriginal();
    config(['nir.administrator.email' => $officeMembership->user->email, 'nir.administrator.password' => null]);

    $this->seed(AdministratorSeeder::class);

    expect($officeMembership->fresh()->getRawOriginal())->toBe($before);
    $this->assertDatabaseHas('organization_memberships', ['user_id' => $officeMembership->user_id, 'role' => 'platform_admin', 'status' => 'approved', 'lgu_id' => null]);
});

test('the main seeder provisions only an explicitly configured administrator', function () {
    config(['nir.administrator.email' => null]);
    $this->seed(DatabaseSeeder::class);
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('organizations', 0);

    config(['nir.administrator.email' => 'synthetic-admin@example.test']);
    $this->seed(DatabaseSeeder::class);
    $this->assertDatabaseCount('users', 1);
});

test('administrator seeding requires a valid email and name without creating partial records', function (string $field, ?string $value) {
    config(['nir.administrator.'.$field => $value]);

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(ValidationException::class);
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('organizations', 0);
    $this->assertDatabaseCount('organization_memberships', 0);
})->with([
    'no email' => ['email', null],
    'invalid email' => ['email', 'invalid'],
    'no name' => ['name', null],
]);

test('new administrator accounts require a strong password without a fallback', function (?string $password) {
    config(['nir.administrator.password' => $password]);

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(ValidationException::class);
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('organizations', 0);
})->with([null, 'password', 'Short!Ab1', 'OnlyLettersLongPassword!', 'ONLYUPPERCASE123!', 'lowercase123!long', 'MixedCasePassword123']);

test('administrator seeding does not restore a suspended account', function () {
    $user = User::factory()->create(['email' => 'synthetic-admin@example.test', 'status' => 'suspended']);

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(ValidationException::class);
    expect($user->fresh()->getRawOriginal('status'))->toBe('suspended');
    $this->assertDatabaseCount('organization_memberships', 0);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('administrator seeding does not restore suspended or rejected memberships', function (string $status) {
    $membership = platformMember();
    $membership->update(['status' => $status]);
    config(['nir.administrator.email' => $membership->user->email]);

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(ValidationException::class);
    expect($membership->fresh()->getRawOriginal('status'))->toBe($status);
    $this->assertDatabaseCount('audit_logs', 0);
})->with(['suspended', 'rejected']);

test('administrator seeding refuses an unavailable platform organization and rolls back account creation', function (array $attributes) {
    Organization::factory()->create(['type' => 'platform', 'lgu_id' => null, ...$attributes]);

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(ValidationException::class);
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('organization_memberships', 0);
    $this->assertDatabaseCount('audit_logs', 0);
})->with([
    'inactive' => [['is_active' => false]],
    'unverified' => [['verification_status' => 'pending']],
]);

test('failed administrator auditing rolls back all provisioning writes', function () {
    $this->mock(Audit::class, fn (MockInterface $mock) => $mock->shouldReceive('record')->once()->andThrow(new RuntimeException('Synthetic audit failure')));

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(RuntimeException::class);
    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('organizations', 0);
    $this->assertDatabaseCount('organization_memberships', 0);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('explicit administrator password resets revoke sessions while preserving MFA', function () {
    $membership = platformMember();
    $user = $membership->user;
    $mfa = $user->getRawOriginal('two_factor_secret');
    DB::table('sessions')->insert(['id' => 'synthetic-admin-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
    config(['nir.administrator.email' => $user->email, 'nir.administrator.reset_password' => true]);

    $this->seed(AdministratorSeeder::class);

    $user->refresh();
    expect(Hash::check('Synthetic!Password123', $user->password))->toBeTrue()
        ->and($user->remember_token)->toBeNull()
        ->and($user->getRawOriginal('two_factor_secret'))->toBe($mfa);
    $this->assertDatabaseMissing('sessions', ['id' => 'synthetic-admin-session']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'account.password_updated', 'subject_id' => $user->id]);
});

test('the local password exception supports new and existing administrators without repeated resets', function (bool $existing) {
    $user = $existing ? User::factory()->withTwoFactor()->create(['email' => 'synthetic-admin@example.test']) : null;
    $mfa = $user?->getRawOriginal('two_factor_secret');
    config(['nir.administrator.password' => 'syntheticlocal123', 'nir.administrator.reset_password' => true, 'nir.administrator.allow_local_password' => true]);
    app()->detectEnvironment(fn () => 'local');
    try {
        $this->seed(AdministratorSeeder::class);
        $user = User::query()->sole();
        $hash = $user->password;
        $auditCount = AuditLog::query()->count();
        DB::table('sessions')->insert(['id' => 'synthetic-new-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);

        $this->seed(AdministratorSeeder::class);

        $user->refresh();
        expect(Hash::check('syntheticlocal123', $user->password))->toBeTrue()
            ->and($user->password)->toBe($hash)
            ->and($user->getRawOriginal('two_factor_secret'))->toBe($mfa)
            ->and(AuditLog::query()->count())->toBe($auditCount);
        $this->assertDatabaseHas('sessions', ['id' => 'synthetic-new-session']);
        $this->assertDatabaseCount('organization_memberships', 1);
        if (! $existing) {
            app()->detectEnvironment(fn () => 'testing');
            $this->post(route('super-admin.login.store'), ['email' => $user->email, 'password' => 'syntheticlocal123'])->assertRedirect(route('dashboard', absolute: false));
            $this->assertAuthenticatedAs($user);
        }
    } finally {
        app()->detectEnvironment(fn () => 'testing');
    }
})->with([false, true]);

test('the administrator password exception is rejected outside local development', function (string $environment) {
    config(['nir.administrator.allow_local_password' => true]);
    app()->detectEnvironment(fn () => $environment);
    try {
        expect(fn () => app()->call([app(AdministratorSeeder::class), 'run']))->toThrow(ValidationException::class);
        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('organization_memberships', 0);
    } finally {
        app()->detectEnvironment(fn () => 'testing');
    }
})->with(['testing', 'production']);

test('explicit administrator password resets require a configured password', function () {
    $user = User::factory()->create(['email' => 'synthetic-admin@example.test']);
    $hash = $user->password;
    config(['nir.administrator.reset_password' => true, 'nir.administrator.password' => null]);

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(ValidationException::class);
    expect($user->fresh()->password)->toBe($hash);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('failed password reset auditing restores the password and existing sessions', function () {
    $membership = platformMember();
    $user = $membership->user;
    $hash = $user->password;
    config(['nir.administrator.email' => $user->email, 'nir.administrator.reset_password' => true]);
    DB::table('sessions')->insert(['id' => 'synthetic-retained-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
    $this->mock(Audit::class, fn (MockInterface $mock) => $mock->shouldReceive('record')->once()->andThrow(new RuntimeException('Synthetic audit failure')));

    expect(fn () => $this->seed(AdministratorSeeder::class))->toThrow(RuntimeException::class);
    expect($user->fresh()->password)->toBe($hash);
    $this->assertDatabaseHas('sessions', ['id' => 'synthetic-retained-session']);
    $this->assertDatabaseCount('audit_logs', 0);
});
