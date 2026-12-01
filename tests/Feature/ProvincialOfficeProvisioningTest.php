<?php

use App\Enums\AccountStatus;
use App\Enums\LguClassification;
use App\Models\AuditLog;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Models\User;
use App\Notifications\OrganizationInvited;
use App\Services\LguApplications;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

function nirRegionalAdministrator(?Region $region = null): OrganizationMembership
{
    return OrganizationMembership::factory()->regionalAdmin($region)->create();
}

function actAsGovernmentMember(OrganizationMembership $membership): void
{
    test()->actingAs($membership->user)->withSession(['active_membership_id' => $membership->id]);
}

test('NIR administrators see only provinces and offices in their regional scope', function () {
    $region = Region::factory()->create();
    $otherRegion = Region::factory()->create();
    $province = Province::factory()->for($region)->create(['name' => 'Synthetic in-scope province']);
    $otherProvince = Province::factory()->for($otherRegion)->create(['name' => 'Synthetic outside province']);
    Organization::factory()->provincial($province)->create(['name' => 'In-scope Provincial Tourism Office']);
    Organization::factory()->provincial($otherProvince)->create(['name' => 'Outside Provincial Tourism Office']);
    $administrator = nirRegionalAdministrator($region);

    actAsGovernmentMember($administrator);

    $this->get(route('government.provincial-offices.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('government/provincial-offices/index')
        ->has('provinces', 1)
        ->where('provinces.0.id', $province->id)
        ->where('provinces.0.office.name', 'In-scope Provincial Tourism Office')
        ->where('tenancy.canProvisionProvincialOffices', true));
});

test('NIR provisions one verified province office and a secure designated officer invitation', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create(['name' => 'Synthetic secure province']);
    $email = 'designated.provincial@example.test';

    actAsGovernmentMember($administrator);
    $this->post(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => strtoupper($email),
    ])->assertRedirect(route('government.provincial-offices.index'));

    $office = Organization::query()->where('type', 'province')->where('province_id', $province->id)->sole();
    $invitation = OrganizationInvitation::query()->where('organization_id', $office->id)->sole();
    expect($office->name)->toBe('Synthetic secure province Provincial Tourism Office')
        ->and($office->is_active)->toBeTrue()
        ->and($office->verification_status->value)->toBe('verified')
        ->and($office->verified_by)->toBe($administrator->user_id)
        ->and($invitation->email)->toBe($email)
        ->and($invitation->role->value)->toBe('provincial_admin')
        ->and(User::query()->where('email', $email)->exists())->toBeFalse();
    $this->assertDatabaseHas('audit_logs', ['action' => 'provincial_office.provisioned', 'subject_id' => $office->id]);
    $this->assertDatabaseHas('audit_logs', ['action' => 'invitation.created', 'organization_id' => $office->id]);
    Notification::assertSentOnDemand(OrganizationInvited::class, function (OrganizationInvited $notification) use ($invitation) {
        return strlen($notification->token) === 64
            && hash('sha256', $notification->token) === $invitation->token_hash
            && ! str_contains(json_encode($invitation->toArray()), $notification->token);
    });
});

test('provisioning reuses an available province office without changing its profile', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create();
    $office = Organization::factory()->provincial($province)->create([
        'name' => 'Reviewed existing office name',
        'contact_email' => 'public-office@example.test',
    ]);

    actAsGovernmentMember($administrator);
    $this->post(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => 'new-officer@example.test',
    ])->assertRedirect();

    expect(Organization::query()->where('type', 'province')->where('province_id', $province->id)->count())->toBe(1)
        ->and($office->fresh()->name)->toBe('Reviewed existing office name')
        ->and($office->fresh()->contact_email)->toBe('public-office@example.test');
    $this->assertDatabaseHas('organization_invitations', ['organization_id' => $office->id, 'email' => 'new-officer@example.test', 'role' => 'provincial_admin']);
    $this->assertDatabaseMissing('audit_logs', ['action' => 'provincial_office.provisioned', 'subject_id' => $office->id]);
});

test('province office provisioning rejects foreign scope and privileged field injection', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $outside = Province::factory()->create();
    actAsGovernmentMember($administrator);

    $this->postJson(route('government.provincial-offices.store'), [
        'province_id' => $outside->id,
        'officer_email' => 'outside@example.test',
    ])->assertUnprocessable()->assertJsonValidationErrors('province_id');
    $this->postJson(route('government.provincial-offices.store'), [
        'province_id' => Province::factory()->for($administrator->organization->region)->create()->id,
        'officer_email' => 'injected@example.test',
        'role' => 'platform_admin',
        'status' => 'approved',
        'password' => 'SharedPassword123!',
    ])->assertUnprocessable()->assertJsonValidationErrors(['role', 'status', 'password']);
    expect(OrganizationInvitation::query()->count())->toBe(0);
});

test('platform administrators provincial administrators and analysts cannot use NIR provisioning', function (string $role) {
    $region = Region::factory()->create();
    $member = match ($role) {
        'platform_admin' => platformMember(),
        'provincial_admin' => OrganizationMembership::factory()->provincialAdmin(Province::factory()->for($region)->create())->create(),
        'regional_analyst' => OrganizationMembership::factory()->for(Organization::factory()->regional($region))->create(['role' => $role, 'lgu_id' => null]),
        'provincial_analyst' => OrganizationMembership::factory()->for(Organization::factory()->provincial(Province::factory()->for($region)->create()))->create(['role' => $role, 'lgu_id' => null]),
    };
    actAsGovernmentMember($member);

    $this->getJson(route('government.provincial-offices.index'))->assertForbidden();
    $this->postJson(route('government.provincial-offices.store'), [
        'province_id' => Province::factory()->for($region)->create()->id,
        'officer_email' => 'forbidden@example.test',
    ])->assertForbidden();
})->with(['platform_admin', 'provincial_admin', 'regional_analyst', 'provincial_analyst']);

test('NIR cannot invite itself or an inactive account as the designated officer', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create();
    actAsGovernmentMember($administrator);

    $this->postJson(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => $administrator->user->email,
    ])->assertUnprocessable()->assertJsonValidationErrors('officer_email');

    $inactive = User::factory()->create(['status' => AccountStatus::Suspended]);
    $this->postJson(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => $inactive->email,
    ])->assertUnprocessable()->assertJsonValidationErrors('officer_email');
    expect(Organization::query()->where('type', 'province')->where('province_id', $province->id)->exists())->toBeFalse();
});

test('NIR does not silently reactivate an unavailable existing province office', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create();
    $office = Organization::factory()->provincial($province)->create(['is_active' => false, 'verification_status' => 'rejected']);
    actAsGovernmentMember($administrator);

    $this->postJson(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => 'officer@example.test',
    ])->assertUnprocessable()->assertJsonValidationErrors('province_id');
    expect($office->fresh()->is_active)->toBeFalse()
        ->and($office->fresh()->verification_status->value)->toBe('rejected')
        ->and(OrganizationInvitation::query()->count())->toBe(0);
});

test('the database permits only one Provincial Tourism office per province', function () {
    $province = Province::factory()->create();
    Organization::factory()->provincial($province)->create();

    expect(fn () => Organization::factory()->provincial($province)->create())->toThrow(QueryException::class);
});

test('invited officer remains pending until NIR approves the provincial membership', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create();
    actAsGovernmentMember($administrator);
    $this->post(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => 'activation@example.test',
    ])->assertRedirect();

    $token = '';
    Notification::assertSentOnDemand(OrganizationInvited::class, function (OrganizationInvited $notification) use (&$token) {
        $token = $notification->token;

        return true;
    });
    $officer = User::factory()->create(['email' => 'activation@example.test']);
    $this->actingAs($officer)->post(route('invitations.accept', $token))->assertRedirect(route('workspace.index'));
    $membership = OrganizationMembership::query()->where('user_id', $officer->id)->sole();
    expect($membership->role->value)->toBe('provincial_admin')->and($membership->status->value)->toBe('pending');

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page->has('tenancy.choices', 0));
    actAsGovernmentMember($administrator);
    $this->get(route('members.index', $membership->organization_id))->assertOk();
    $this->patch(route('memberships.update', [$membership->organization_id, $membership->id]), [
        'role' => 'provincial_admin',
        'status' => 'approved',
    ])->assertRedirect();

    expect($membership->fresh()->status->value)->toBe('approved')
        ->and($membership->fresh()->approved_by)->toBe($administrator->user_id);
    $this->actingAs($officer)->withSession(['active_membership_id' => $membership->id])
        ->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->where('tenancy.active.role', 'provincial_admin')
        ->where('tenancy.canProvisionProvincialOffices', false));
});

test('NIR can invite a new officer who activates and signs into the shared portal with province-only oversight', function () {
    Notification::fake();
    $region = Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE]);
    $administrator = nirRegionalAdministrator($region);
    $province = Province::factory()->for($region)->create(['name' => 'Negros Occidental']);
    $otherProvince = Province::factory()->for($region)->create(['name' => 'Negros Oriental']);
    Province::factory()->for($region)->create(['name' => 'Siquijor']);
    Province::factory()->create();
    $lgu = Lgu::factory()->for($province)->create(['name' => 'In-scope municipality']);
    Organization::factory()->for($lgu)->create();
    $unprovisioned = Lgu::factory()->for($province)->create(['name' => 'Unprovisioned municipality']);
    Lgu::factory()->for($otherProvince)->create();
    Lgu::factory()->for($province)->create([
        'name' => 'Bacolod',
        'classification' => LguClassification::HighlyUrbanizedCity,
        'independent_admin_status' => true,
    ]);
    $email = 'new-provincial-officer@example.test';
    $credentials = ['email' => $email, 'password' => 'Provincial-Password-34!'];
    $adminCredentials = ['email' => $administrator->user->email, 'password' => 'password'];

    $this->post(route('super-admin.login.store'), $adminCredentials)->assertRedirectToRoute('dashboard');
    $this->get(route('government.provincial-offices.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('provinces', 3)
        ->where('tenancy.canProvisionProvincialOffices', true));
    $this->post(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => $email,
    ])->assertRedirect();

    $token = '';
    Notification::assertSentOnDemand(OrganizationInvited::class, function (OrganizationInvited $notification) use (&$token) {
        $token = $notification->token;

        return true;
    });
    $this->post(route('logout'))->assertRedirect();
    $this->get(route('invitations.show', $token))->assertRedirectToRoute('invitations.provincial-setup', $token);
    $this->get(route('invitations.provincial-setup', $token))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('auth/provincial-invitation')
        ->where('email', $email)
        ->where('existingAccount', false));
    $this->post(route('invitations.provincial-activate', $token), [
        'name' => 'Provincial Officer',
        'password' => $credentials['password'],
        'password_confirmation' => $credentials['password'],
        'email' => 'cannot-override@example.test',
    ])->assertRedirectToRoute('super-admin.login');
    $this->getJson(route('invitations.provincial-setup', $token))->assertGone();

    $officer = User::query()->where('email', $email)->sole();
    $membership = $officer->memberships()->sole();
    expect($officer->hasVerifiedEmail())->toBeTrue()
        ->and(Hash::check($credentials['password'], $officer->password))->toBeTrue()
        ->and($membership->status->value)->toBe('pending');
    $this->postJson(route('super-admin.login.store'), $credentials)->assertUnprocessable();
    $this->assertGuest();

    $this->post(route('super-admin.login.store'), $adminCredentials)->assertRedirectToRoute('dashboard');
    $this->patch(route('memberships.update', [$membership->organization_id, $membership->id]), [
        'role' => 'provincial_admin',
        'status' => 'approved',
    ])->assertRedirect();
    $this->post(route('logout'))->assertRedirect();

    $this->post(route('super-admin.login.store'), $credentials)->assertRedirectToRoute('dashboard');
    $this->assertAuthenticatedAs($officer);
    $this->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('tenancy.active.role', 'provincial_admin')
        ->where('tenancy.canManageLguMemberships', false)
        ->where('tenancy.canProvisionProvincialOffices', false)
        ->where('provincialOverview.province', $province->name)
        ->has('provincialOverview.lgus', 2)
        ->where('provincialOverview.lgus.0.id', $lgu->id)
        ->where('provincialOverview.lgus.0.hasVerifiedOffice', true)
        ->where('provincialOverview.lgus.1.id', $unprovisioned->id)
        ->where('provincialOverview.lgus.1.hasVerifiedOffice', false));
    $this->get(route('moderation.index'))->assertOk();
    $this->get(route('arrivals.queue'))->assertOk();
    $this->get(route('arrival-reports.aggregate'))->assertOk();
    $this->getJson(route('government.provincial-offices.index'))->assertForbidden();
    $this->getJson(route('government.lgu-applications.index'))->assertForbidden();
});

test('NIR cannot manage a Provincial Tourism membership in another region', function () {
    $administrator = nirRegionalAdministrator();
    $outsideOffice = Organization::factory()->provincial()->create();
    $outsideMember = OrganizationMembership::factory()->for($outsideOffice)->create(['role' => 'provincial_admin', 'lgu_id' => null, 'status' => 'pending']);
    actAsGovernmentMember($administrator);

    $this->getJson(route('members.index', $outsideOffice))->assertForbidden();
    $this->patchJson(route('memberships.update', [$outsideOffice, $outsideMember]), [
        'role' => 'provincial_admin',
        'status' => 'approved',
    ])->assertForbidden();
});

test('a Provincial Tourism invitation preserves an existing account and requires its current password', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create();
    $officer = User::factory()->create();
    $originalPasswordHash = $officer->password;

    actAsGovernmentMember($administrator);
    $this->post(route('government.provincial-offices.store'), [
        'province_id' => $province->id,
        'officer_email' => $officer->email,
    ])->assertRedirect();
    $token = '';
    Notification::assertSentOnDemand(OrganizationInvited::class, function (OrganizationInvited $notification) use (&$token) {
        $token = $notification->token;

        return true;
    });
    $this->post(route('logout'))->assertRedirect();

    $this->get(route('invitations.provincial-setup', $token))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('existingAccount', true));
    $this->postJson(route('invitations.provincial-activate', $token), ['password' => 'wrong-password'])
        ->assertUnprocessable()->assertJsonValidationErrors('password');
    expect($officer->memberships()->exists())->toBeFalse();

    $this->post(route('invitations.provincial-activate', $token), ['password' => 'password'])
        ->assertRedirectToRoute('super-admin.login');
    expect($officer->fresh()->password)->toBe($originalPasswordHash)
        ->and($officer->memberships()->sole()->status->value)->toBe('pending');
});

test('audit persistence failure rolls back the province office and invitation', function () {
    Notification::fake();
    $administrator = nirRegionalAdministrator();
    $province = Province::factory()->for($administrator->organization->region)->create();
    actAsGovernmentMember($administrator);
    AuditLog::creating(fn () => throw new RuntimeException('Synthetic audit failure'));
    $this->withoutExceptionHandling();

    try {
        expect(fn () => $this->post(route('government.provincial-offices.store'), [
            'province_id' => $province->id,
            'officer_email' => 'rollback@example.test',
        ]))->toThrow(RuntimeException::class);
        $this->assertDatabaseMissing('organizations', ['type' => 'province', 'province_id' => $province->id]);
        $this->assertDatabaseMissing('organization_invitations', ['email' => 'rollback@example.test']);
    } finally {
        AuditLog::flushEventListeners();
    }
});
