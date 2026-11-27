<?php

use App\Enums\AccountStatus;
use App\Models\AuditLog;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Notifications\OrganizationInvited;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

test('guests and unverified users cannot access administrative routes', function () {
    $this->get(route('admin.organizations.index'))->assertRedirect(route('login'));
    $this->actingAs(User::factory()->unverified()->create())->get(route('admin.organizations.index'))->assertRedirect(route('verification.notice'));
});
test('approved platform administrators can use management with password authentication', function () {
    $admin = platformMember();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id, 'auth.password_confirmed_at' => time()]);
    $this->get(route('admin.organizations.index'))->assertOk();
    $this->get(route('security.edit'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('settings/security')
        ->missing('tenancy.mfaRequired')
        ->missing('canManageTwoFactor')
        ->missing('twoFactorEnabled'));
});
test('suspension prevents login and invalidates an existing authenticated session', function () {
    $user = User::factory()->create();
    $user->forceFill(['status' => AccountStatus::Suspended])->save();
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->actingAs($user)->getJson(route('dashboard'))->assertForbidden();
    $this->assertGuest();
});
test('platform administrators suspend accounts with an audit trail and session revocation', function () {
    $admin = platformMember();
    $user = User::factory()->create();
    DB::table('sessions')->insert(['id' => 'synthetic-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->patch(route('admin.accounts.update', $user), ['status' => 'suspended', 'reason' => 'access_removed'])->assertRedirect();
    expect($user->fresh()->status)->toBe(AccountStatus::Suspended);
    $this->assertDatabaseMissing('sessions', ['id' => 'synthetic-session']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'account.status_changed', 'subject_id' => $user->id]);
    $this->patchJson(route('admin.accounts.update', $admin->user), ['status' => 'suspended', 'reason' => 'access_removed'])->assertForbidden();
});
test('LGU administrators invite staff without granting platform roles', function () {
    Notification::fake();
    $admin = tenantMember();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id]);
    $this->postJson(route('invitations.store', $admin->organization), ['email' => 'synthetic-invite@example.test', 'role' => 'platform_admin'])->assertUnprocessable();
    $this->post(route('invitations.store', $admin->organization), ['email' => 'synthetic-invite@example.test', 'role' => 'lgu_staff'])->assertRedirect();
    $invite = OrganizationInvitation::query()->sole();
    Notification::assertSentOnDemand(OrganizationInvited::class, function ($notification) use ($invite) {
        return $invite->token_hash === hash('sha256', $notification->token) && strlen($notification->token) === 64;
    });
    expect($invite->toArray())->not->toHaveKey('token_hash');
    expect(json_encode(AuditLog::query()->get()->toArray()))->not->toContain($invite->token_hash);
});
test('invitation acceptance is email-bound single-use and creates a pending membership', function () {
    $user = User::factory()->create();
    $token = str_repeat('a', 64);
    $invite = OrganizationInvitation::factory()->create(['email' => $user->email, 'token_hash' => hash('sha256', $token)]);
    $this->actingAs(User::factory()->create())->getJson(route('invitations.show', $token))->assertForbidden();
    $this->actingAs($user)->get(route('invitations.show', $token))->assertOk()->assertInertia(fn (Assert $page) => $page->component('invitations/show')->where('role', 'lgu_staff'));
    $this->post(route('invitations.accept', $token))->assertRedirect(route('workspace.index'));
    $this->assertDatabaseHas('organization_memberships', ['user_id' => $user->id, 'organization_id' => $invite->organization_id, 'status' => 'pending', 'role' => 'lgu_staff']);
    $this->postJson(route('invitations.accept', $token))->assertGone();
    $this->get(route('workspace.index'))->assertInertia(fn (Assert $page) => $page->has('tenancy.choices', 0));
});
test('expired and revoked invitations cannot be accepted', function () {
    $user = User::factory()->create();
    $token = str_repeat('b', 64);
    $invite = OrganizationInvitation::factory()->create(['email' => $user->email, 'token_hash' => hash('sha256', $token), 'expires_at' => now()->subMinute()]);
    $this->actingAs($user)->postJson(route('invitations.accept', $token))->assertGone();
    $invite->update(['expires_at' => now()->addDay(), 'revoked_at' => now()]);
    $this->postJson(route('invitations.accept', $token))->assertGone();
    expect(OrganizationMembership::query()->count())->toBe(0);
});
test('staff and other LGUs cannot list members invite or revoke an invitation', function () {
    $a = tenantMember('lgu_staff');
    $b = tenantMember();
    $invite = OrganizationInvitation::factory()->for($b->organization)->create();
    $this->actingAs($a->user)->withSession(['active_membership_id' => $a->id]);
    $this->getJson(route('members.index', $b->organization))->assertForbidden();
    $this->postJson(route('invitations.store', $b->organization), ['email' => 'test@example.test', 'role' => 'lgu_staff'])->assertForbidden();
    $this->deleteJson(route('invitations.revoke', [$b->organization, $invite]))->assertForbidden();
});
test('local administrators approve only staff and cannot demote office administrators', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $otherAdmin = tenantMember('lgu_admin', $admin->organization);
    $staff->update(['status' => 'pending']);
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id]);
    $this->patch(route('memberships.update', [$admin->organization, $staff]), ['role' => 'lgu_staff', 'status' => 'approved'])->assertRedirect();
    $this->patchJson(route('memberships.update', [$admin->organization, $otherAdmin]), ['role' => 'lgu_staff', 'status' => 'suspended'])->assertForbidden();
    $this->patchJson(route('memberships.update', [$admin->organization, $staff]), ['role' => 'lgu_admin', 'status' => 'approved'])->assertUnprocessable();
});
test('private pages share only eligible memberships and server permissions', function () {
    $member = tenantMember();
    $other = tenantMember();
    $this->actingAs($member->user)->withSession(['active_membership_id' => $member->id])->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page->where('tenancy.active.id', $member->id)->has('tenancy.choices', 1)->where('tenancy.canManagePlatform', false)->where('tenancy.canManageMembers', true));
});
test('audit history is platform-only and cannot be modified through web routes', function () {
    $member = tenantMember();
    $this->actingAs($member->user)->withSession(['active_membership_id' => $member->id])->getJson(route('admin.audit.index'))->assertForbidden();
    $this->patchJson('/admin/audit/1', ['action' => 'forged'])->assertNotFound();
});
test('authentication audit does not retain submitted credentials', function () {
    $user = User::factory()->create();
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'synthetic-secret-wrong']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'auth.failed']);
    expect(json_encode(AuditLog::query()->get()->toArray()))->not->toContain('synthetic-secret-wrong')->not->toContain($user->password);
});
test('error pages render safe messages and security headers', function () {
    $this->get('/synthetic-missing-page')->assertNotFound()->assertHeader('Referrer-Policy', 'no-referrer')->assertInertia(fn (Assert $page) => $page->component('errors/status')->where('status', 404)->where('message', 'Page not found'));
});

test('registration and recovery endpoints are rate limited', function () {
    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson(route('register.store'), [])->assertUnprocessable();
    }
    $this->postJson(route('register.store'), [])->assertTooManyRequests();
    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson(route('password.email'), [])->assertUnprocessable();
    }
    $this->postJson(route('password.email'), [])->assertTooManyRequests();
});
test('suspended accounts cannot bypass status enforcement through another login mechanism', function () {
    $user = User::factory()->create();
    $user->forceFill(['status' => 'suspended'])->save();
    expect(fn () => Auth::login($user))->toThrow(ValidationException::class);
    $this->assertGuest();
    $this->assertDatabaseHas('audit_logs', ['action' => 'auth.suspended_login_denied']);
});
test('approved platform administrators cannot delete their own account', function () {
    $admin = platformMember();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->deleteJson(route('profile.destroy'), ['password' => 'password'])->assertForbidden();
    $this->assertDatabaseHas('users', ['id' => $admin->user_id]);
});
test('existing-account bootstrap preserves its password and produces a verified platform assignment', function () {
    $user = User::factory()->create();
    $hash = $user->password;
    $this->artisan('nir:bootstrap-admin', ['email' => $user->email, '--existing' => true])->assertSuccessful();
    expect($user->fresh()->password)->toBe($hash);
    $this->assertDatabaseHas('organization_memberships', ['user_id' => $user->id, 'role' => 'platform_admin', 'status' => 'approved']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'administrator.bootstrapped']);
});
test('bootstrap creates an administrator only after validated hidden password confirmation', function () {
    $this->artisan('nir:bootstrap-admin', ['email' => 'synthetic-admin@example.test', '--name' => 'Synthetic administrator'])
        ->expectsQuestion('Password (12+ characters, mixed case, numbers and symbols)', 'Synthetic!Password123')
        ->expectsQuestion('Confirm password', 'Synthetic!Password123')->assertSuccessful();
    $user = User::query()->where('email', 'synthetic-admin@example.test')->sole();
    expect(Hash::check('Synthetic!Password123', $user->password))->toBeTrue()->and($user->hasVerifiedEmail())->toBeTrue();
    $this->assertDatabaseHas('organization_memberships', ['user_id' => $user->id, 'role' => 'platform_admin', 'status' => 'approved']);
});
test('audit persistence failure rolls back a membership grant', function () {
    $admin = platformMember();
    $office = Organization::factory()->create();
    $user = User::factory()->create();
    AuditLog::creating(fn () => throw new RuntimeException('Synthetic audit failure'));
    $this->withoutExceptionHandling();
    try {
        expect(fn () => $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->post(route('memberships.store', $office), ['email' => $user->email, 'role' => 'lgu_staff', 'status' => 'approved']))->toThrow(RuntimeException::class);
        $this->assertDatabaseMissing('organization_memberships', ['user_id' => $user->id]);
    } finally {
        AuditLog::flushEventListeners();
    }
});
test('enterprise owners manage only their own enterprise staff', function () {
    $org = Organization::factory()->create(['type' => 'enterprise']);
    $owner = tenantMember('enterprise_owner', $org);
    $other = tenantMember();
    $this->actingAs($owner->user)->withSession(['active_membership_id' => $owner->id]);
    $this->get(route('members.index', $org))->assertOk();
    $this->getJson(route('members.index', $other->organization))->assertForbidden();
    $this->postJson(route('memberships.store', $org), ['email' => User::factory()->create()->email, 'role' => 'lgu_admin', 'status' => 'approved'])->assertUnprocessable();
});
test('every platform registry screen is reachable with an approved membership', function () {
    $admin = platformMember();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id]);
    foreach (['admin.geography.index', 'admin.organizations.index', 'admin.accounts.index', 'admin.audit.index'] as $route) {
        $this->get(route($route))->assertOk();
    }
});
