<?php

use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

test('trusted command assigns an existing platform administrator to NIR Tourism without changing credentials', function () {
    $platform = platformMember();
    $region = Region::factory()->create(['name' => 'Synthetic Negros Island Region']);
    $password = $platform->user->password;
    DB::table('sessions')->insert(['id' => 'synthetic-before-nir-assignment', 'user_id' => $platform->user_id, 'payload' => '', 'last_activity' => time()]);

    $this->artisan('nir:provision-nir-tourism', [
        'email' => $platform->user->email,
        'region' => $region->psgc_code,
    ])->assertSuccessful();

    $membership = OrganizationMembership::query()->where('user_id', $platform->user_id)->where('role', 'regional_admin')->sole();
    expect($platform->user->fresh()->password)->toBe($password)
        ->and($membership->status->value)->toBe('approved')
        ->and($membership->organization->region_id)->toBe($region->id)
        ->and($membership->organization->type->value)->toBe('region');
    $this->assertDatabaseMissing('sessions', ['id' => 'synthetic-before-nir-assignment']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'nir_tourism.administrator_provisioned', 'subject_id' => $membership->id]);
});

test('NIR Tourism provisioning is idempotent and preserves other memberships', function () {
    $platform = platformMember();
    $region = Region::factory()->create();
    $arguments = ['email' => $platform->user->email, 'region' => $region->psgc_code];
    $this->artisan('nir:provision-nir-tourism', $arguments)->assertSuccessful();
    $membership = OrganizationMembership::query()->where('role', 'regional_admin')->sole()->getRawOriginal();
    $audits = AuditLog::query()->count();

    $this->travel(1)->hour();
    $this->artisan('nir:provision-nir-tourism', $arguments)->assertSuccessful();

    expect(OrganizationMembership::query()->where('role', 'regional_admin')->sole()->getRawOriginal())->toBe($membership)
        ->and(AuditLog::query()->count())->toBe($audits);
    $this->assertDatabaseCount('organization_memberships', 2);
    $this->assertDatabaseCount('organizations', 2);
});

test('NIR Tourism provisioning requires an existing approved platform administrator', function () {
    $user = User::factory()->create();
    $region = Region::factory()->create();

    $this->artisan('nir:provision-nir-tourism', ['email' => $user->email, 'region' => $region->psgc_code])->assertFailed();
    $this->assertDatabaseMissing('organizations', ['type' => 'region', 'region_id' => $region->id]);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('NIR Tourism provisioning refuses unavailable offices and suspended assignments', function (string $state) {
    $platform = platformMember();
    $region = Region::factory()->create();
    $office = Organization::factory()->regional($region)->create();
    if ($state === 'office') {
        $office->update(['is_active' => false]);
    } else {
        OrganizationMembership::factory()->for($office)->for($platform->user)->create([
            'role' => 'regional_admin',
            'status' => 'suspended',
            'lgu_id' => null,
        ]);
    }

    $this->artisan('nir:provision-nir-tourism', ['email' => $platform->user->email, 'region' => $region->psgc_code])->assertFailed();
    $this->assertDatabaseMissing('audit_logs', ['action' => 'nir_tourism.administrator_provisioned']);
})->with(['office', 'membership']);

test('the database permits only one regional Tourism office per region', function () {
    $region = Region::factory()->create();
    Organization::factory()->regional($region)->create();

    expect(fn () => Organization::factory()->regional($region)->create())->toThrow(QueryException::class);
});
