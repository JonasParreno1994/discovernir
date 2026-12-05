<?php

use App\Models\AuditLog;
use App\Models\Barangay;
use App\Models\CatalogCategory;
use App\Models\EnterpriseApplication;
use App\Models\LguApplication;
use App\Models\MobileTouristSession;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Models\User;
use App\Services\EnterpriseApplications;
use App\Services\LguApplications;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function accountManagementAdmin(): OrganizationMembership
{
    return OrganizationMembership::factory()->regionalAdmin(Region::factory()->create([
        'psgc_code' => LguApplications::REGION_CODE,
    ]))->create(['user_id' => User::factory()->create(['name' => 'Z NIR Administrator'])->id]);
}

function accountManagementEnterprise(User $user): EnterpriseApplication
{
    $barangay = Barangay::factory()->create();

    return EnterpriseApplication::query()->create([
        'reference' => (string) Str::ulid(),
        'user_id' => $user->id,
        'lgu_id' => $barangay->lgu_id,
        'barangay_id' => $barangay->id,
        'category_id' => CatalogCategory::factory()->create(['kind' => 'enterprise'])->id,
        'legal_name' => 'Sample Enterprise',
        'trade_name' => 'Sample Enterprise',
        'establishment_type' => 'Resort',
        'address' => 'Sample address',
        'representative_name' => $user->name,
        'representative_position' => 'Owner',
        'representative_phone' => '00000000000',
        'submission_email' => $user->email,
        'permit_path' => 'documents/permit.pdf',
        'authorization_path' => 'documents/authorization.pdf',
    ]);
}

test('the NIR Tourism portal can list and filter LGU enterprise and tourist accounts', function () {
    $admin = accountManagementAdmin();
    $lgu = User::factory()->unverified()->create(['name' => 'A LGU Applicant']);
    LguApplication::factory()->create(['user_id' => $lgu->id]);
    $enterprise = User::factory()->unverified()->create(['name' => 'B Enterprise Applicant', 'email' => 'sample-resort@example.test']);
    accountManagementEnterprise($enterprise);
    $tourist = User::factory()->create(['name' => 'C Tourist']);
    $tourist->touristProfile()->create();
    $other = User::factory()->create(['name' => 'D Other Account']);
    $member = tenantMember('enterprise_staff', Organization::factory()->create(['type' => 'enterprise']));
    $member->user->update(['name' => 'E Enterprise Staff']);

    $this->post(route('super-admin.login.store'), ['email' => $admin->user->email, 'password' => 'password'])
        ->assertRedirect()->assertSessionHas('tourism_portal', 'admin');

    $this->get(route('admin.accounts.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/accounts')->where('tenancy.canManageAccounts', true)->where('tenancy.canManagePlatform', false)
        ->where('accounts.total', 6)
        ->where('accounts.data.0.id', $lgu->id)->where('accounts.data.0.types', ['lgu'])
        ->where('accounts.data.1.id', $enterprise->id)->where('accounts.data.1.types', ['enterprise'])
        ->where('accounts.data.2.id', $tourist->id)->where('accounts.data.2.types', ['tourist'])
        ->where('accounts.data.2.can_edit', true)->where('accounts.data.2.email_verified', true)
        ->where('accounts.data.3.id', $other->id)->where('accounts.data.3.types', [])
        ->where('accounts.data.4.id', $member->user_id)->where('accounts.data.4.types', ['enterprise'])
        ->where('accounts.data.5.can_edit', false)
        ->missing('accounts.data.2.tourist_profile'));

    $this->get(route('admin.accounts.index', ['type' => 'enterprise', 'search' => 'SAMPLE-RESORT']))->assertInertia(fn (Assert $page) => $page
        ->where('accounts.total', 1)->where('accounts.data.0.id', $enterprise->id));
    $this->get(route('admin.accounts.index', ['type' => 'tourist']))->assertInertia(fn (Assert $page) => $page
        ->where('accounts.total', 1)->where('accounts.data.0.id', $tourist->id));
});

test('the NIR Tourism administrator can suspend and restore another user', function () {
    $admin = accountManagementAdmin();
    $tourist = User::factory()->create();
    $tourist->touristProfile()->create();
    $mobileToken = MobileTouristSession::issueFor($tourist);
    DB::table('sessions')->insert(['id' => 'old-tourist-session', 'user_id' => $tourist->id, 'payload' => '', 'last_activity' => time()]);
    $url = route('admin.accounts.update', $tourist);
    $filters = ['type' => 'tourist'];
    $headers = ['X-Inertia' => 'true', 'X-Current-Page' => route('admin.accounts.index', $filters, absolute: false)];

    catalogActAs($admin)->withSession(['_previous.url' => route('dashboard')])
        ->get(route('admin.accounts.index', $filters), ['X-Inertia-Prefetch' => 'true'])
        ->assertOk()->assertSessionHas('_previous.url', route('dashboard'));
    $this->patch($url, ['status' => 'suspended', 'reason' => 'access_removed'], $headers)
        ->assertStatus(303)->assertRedirectToRoute('admin.accounts.index', $filters);
    $this->assertDatabaseHas('users', ['id' => $tourist->id, 'status' => 'suspended']);
    $this->assertDatabaseMissing('sessions', ['id' => 'old-tourist-session']);
    $this->assertDatabaseMissing('mobile_tourist_sessions', ['user_id' => $tourist->id]);
    $this->assertDatabaseHas('audit_logs', ['actor_id' => $admin->user_id, 'subject_id' => $tourist->id, 'action' => 'account.status_changed']);
    $this->post(route('logout'));
    $credentials = ['email' => $tourist->email, 'password' => 'password'];
    $this->post(route('tourist.login.store'), $credentials)->assertSessionHasErrors('email');
    $this->assertGuest();

    catalogActAs($admin)->patch($url, ['status' => 'active', 'reason' => 'access_restored'], $headers)
        ->assertRedirectToRoute('admin.accounts.index', $filters);
    $this->post(route('logout'));
    $this->post(route('tourist.login.store'), $credentials)->assertRedirectToRoute('tourist.index');
    $this->assertAuthenticatedAs($tourist);
    $this->getJson(route('mobile.tourist.account'), ['Authorization' => 'Bearer '.$mobileToken])->assertUnauthorized();
});

test('an administrator can create a tourist account with or without email verification', function (bool $skipEmailVerification) {
    Notification::fake();
    $admin = accountManagementAdmin();
    $password = 'Tourist-test-password-123!';
    $filters = ['type' => 'tourist', 'page' => 2];

    catalogActAs($admin)->withSession(['_previous.url' => route('dashboard')])->post(route('admin.accounts.store'), [
        'name' => 'Manually Registered Tourist',
        'email' => 'New-Tourist@example.test',
        'password' => $password,
        'password_confirmation' => $password,
        ...($skipEmailVerification ? ['skip_email_verification' => '1'] : []),
    ], ['X-Inertia' => 'true', 'X-Current-Page' => route('admin.accounts.index', $filters, absolute: false)])
        ->assertRedirectToRoute('admin.accounts.index', $filters)->assertSessionHasNoErrors();
    $this->assertAuthenticatedAs($admin->user);

    $user = User::query()->where('email', 'new-tourist@example.test')->firstOrFail();
    expect($user->hasVerifiedEmail())->toBe($skipEmailVerification);
    expect($user->touristProfile()->exists())->toBeTrue();
    expect($user->memberships()->exists())->toBeFalse();
    $audit = AuditLog::query()->where('actor_id', $admin->user_id)->where('subject_id', $user->id)
        ->where('action', 'account.created')->sole();
    expect($audit->metadata)->toBe(['email_verification_skipped' => $skipEmailVerification]);

    if ($skipEmailVerification) {
        Notification::assertNothingSent();
    } else {
        Notification::assertSentTo($user, VerifyEmail::class);
    }

    $this->post(route('logout'));
    $this->post(route('tourist.login.store'), ['email' => $user->email, 'password' => $password])
        ->assertRedirectToRoute('tourist.index');
    $this->assertAuthenticatedAs($user);
})->with([true, false]);

test('creating a tourist account rejects duplicate email addresses and invalid verification choices', function () {
    $admin = accountManagementAdmin();
    $existing = User::factory()->unverified()->create(['email' => 'existing-tourist@example.test']);

    catalogActAs($admin)->postJson(route('admin.accounts.store'), [
        'name' => 'Duplicate Tourist',
        'email' => strtoupper($existing->email),
        'password' => 'Tourist-test-password-123!',
        'password_confirmation' => 'Different-password-123!',
        'skip_email_verification' => 'invalid',
    ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'password', 'skip_email_verification']);

    expect($existing->refresh()->hasVerifiedEmail())->toBeFalse();
    $this->assertDatabaseMissing('users', ['name' => 'Duplicate Tourist']);
});

test('administrators can change account credentials and choose whether a new email needs verification', function (bool $skipEmailVerification) {
    Notification::fake();
    $admin = accountManagementAdmin();
    $user = User::factory()->create(['remember_token' => 'old-remember-token', 'email_verified_at' => now()->subDay()]);
    $password = 'Updated-password-123!';
    DB::table('sessions')->insert(['id' => 'old-user-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
    DB::table('password_reset_tokens')->insert(['email' => $user->email, 'token' => 'old-reset-token']);
    $previousEmail = $user->email;
    $filters = ['search' => 'Registered', 'page' => 2];

    catalogActAs($admin)->withSession(['_previous.url' => route('dashboard')])->patch(route('admin.accounts.update-details', $user), [
        'name' => 'Updated User',
        'email' => 'Updated-User@example.test',
        'password' => $password,
        'password_confirmation' => $password,
        ...($skipEmailVerification ? ['skip_email_verification' => '1'] : []),
    ], ['X-Inertia' => 'true', 'X-Current-Page' => route('admin.accounts.index', $filters, absolute: false)])
        ->assertStatus(303)->assertRedirectToRoute('admin.accounts.index', $filters)->assertSessionHasNoErrors();

    $user->refresh();
    expect($user->name)->toBe('Updated User')
        ->and($user->email)->toBe('updated-user@example.test')
        ->and($user->hasVerifiedEmail())->toBe($skipEmailVerification)
        ->and(Hash::check($password, $user->password))->toBeTrue()
        ->and($user->remember_token)->toBeNull();
    $this->assertAuthenticatedAs($admin->user);
    $this->assertDatabaseMissing('sessions', ['id' => 'old-user-session']);
    $this->assertDatabaseMissing('password_reset_tokens', ['email' => $previousEmail]);
    $audit = AuditLog::query()->where('actor_id', $admin->user_id)->where('subject_id', $user->id)
        ->where('action', 'account.details_updated')->sole();
    expect($audit->metadata)->toBe(['fields' => ['name', 'email', 'password', 'email_verified_at'], 'email_verification_skipped' => $skipEmailVerification]);

    if ($skipEmailVerification) {
        Notification::assertNothingSent();
    } else {
        Notification::assertSentTo($user, VerifyEmail::class);
    }
})->with([true, false]);

test('a name-only edit preserves the password and email verification', function () {
    Notification::fake();
    $admin = accountManagementAdmin();
    $user = User::factory()->create();
    $password = $user->password;
    DB::table('sessions')->insert(['id' => 'current-user-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);

    catalogActAs($admin)->patch(route('admin.accounts.update-details', $user), [
        'name' => 'Updated Name',
        'email' => $user->email,
        'password' => '',
        'password_confirmation' => '',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $user->refresh();
    expect($user->name)->toBe('Updated Name')->and($user->password)->toBe($password)->and($user->hasVerifiedEmail())->toBeTrue();
    $this->assertDatabaseHas('sessions', ['id' => 'current-user-session']);
    Notification::assertNothingSent();
});

test('an account edit validates email uniqueness and password confirmation', function () {
    $admin = accountManagementAdmin();
    $user = User::factory()->create();
    $other = User::factory()->create();

    catalogActAs($admin)->patchJson(route('admin.accounts.update-details', $user), [
        'name' => 'Invalid Edit',
        'email' => strtoupper($other->email),
        'password' => 'Updated-password-123!',
        'password_confirmation' => 'Different-password-123!',
    ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);

    expect($user->refresh()->name)->not->toBe('Invalid Edit');
});

test('administrative deletion revokes access and cleans up each account type', function () {
    $admin = accountManagementAdmin();
    $lguDisk = Storage::fake('lgu-verification');
    $enterpriseDisk = Storage::fake(EnterpriseApplications::DISK);
    $lgu = User::factory()->create();
    $application = LguApplication::factory()->create(['user_id' => $lgu->id, 'verification_id_path' => 'documents/lgu.png']);
    $lguDisk->put($application->verification_id_path, 'synthetic ID');
    $enterprise = User::factory()->create();
    $registration = accountManagementEnterprise($enterprise);
    $enterpriseDisk->put($registration->permit_path, 'synthetic permit');
    $enterpriseDisk->put($registration->authorization_path, 'synthetic authorization');
    $tourist = User::factory()->create();
    $tourist->touristProfile()->create();

    foreach ([$lgu, $enterprise, $tourist] as $user) {
        DB::table('sessions')->insert(['id' => 'session-'.$user->id, 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
        DB::table('password_reset_tokens')->insert(['email' => $user->email, 'token' => 'synthetic-token']);
        catalogActAs($admin)->withSession(['_previous.url' => route('dashboard')])->delete(route('admin.accounts.destroy', $user), [], [
            'X-Inertia' => 'true', 'X-Current-Page' => route('admin.accounts.index', absolute: false),
        ])->assertRedirectToRoute('admin.accounts.index')->assertSessionHas('success', 'Account deleted.');
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->assertDatabaseHas('audit_logs', ['actor_id' => $admin->user_id, 'subject_id' => $user->id, 'action' => 'account.deleted']);
    }

    $this->assertDatabaseMissing('lgu_applications', ['id' => $application->id]);
    $this->assertDatabaseMissing('tourist_profiles', ['user_id' => $tourist->id]);
    $this->assertDatabaseHas('enterprise_applications', ['id' => $registration->id, 'user_id' => null, 'submission_email' => '', 'permit_path' => null, 'authorization_path' => null]);
    $lguDisk->assertMissing($application->verification_id_path);
    $enterpriseDisk->assertMissing([$registration->permit_path, $registration->authorization_path]);
});

test('account management rejects non-admins and protects administrator access', function () {
    $admin = accountManagementAdmin();
    $platform = platformMember();
    $user = User::factory()->create();
    $this->postJson(route('admin.accounts.store'), ['skip_email_verification' => true])->assertUnauthorized();
    foreach ([tenantMember(), OrganizationMembership::factory()->regionalAdmin()->create()] as $member) {
        catalogActAs($member)->getJson(route('admin.accounts.index'))->assertForbidden();
        $this->postJson(route('admin.accounts.store'), ['skip_email_verification' => true])->assertForbidden();
        $this->patchJson(route('admin.accounts.update', $user), ['status' => 'suspended', 'reason' => 'access_removed'])->assertForbidden();
        $this->patchJson(route('admin.accounts.update-details', $user), ['name' => 'Unauthorized Edit', 'email' => $user->email])->assertForbidden();
        $this->deleteJson(route('admin.accounts.destroy', $user))->assertForbidden();
    }

    catalogActAs($admin)->getJson(route('admin.audit.index'))->assertForbidden();
    foreach ([$admin->user, $platform->user] as $protected) {
        $this->patchJson(route('admin.accounts.update', $protected), ['status' => 'suspended', 'reason' => 'access_removed'])->assertForbidden();
        $this->patchJson(route('admin.accounts.update-details', $protected), ['name' => 'Protected Admin', 'email' => $protected->email])->assertForbidden();
        $this->deleteJson(route('admin.accounts.destroy', $protected))->assertForbidden();
    }
    catalogActAs($platform)->deleteJson(route('admin.accounts.destroy', $admin->user))->assertForbidden();
    $this->patchJson(route('admin.accounts.update-details', $admin->user), ['name' => 'Regional Admin', 'email' => $admin->user->email])
        ->assertRedirect()->assertSessionHasNoErrors();
});
