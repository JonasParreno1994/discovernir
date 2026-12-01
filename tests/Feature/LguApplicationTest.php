<?php

use App\Enums\LguApplicationStatus;
use App\Enums\MembershipRole;
use App\Models\AuditLog;
use App\Models\CatalogListing;
use App\Models\Lgu;
use App\Models\LguApplication;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Models\User;
use App\Services\Audit;
use App\Services\LguApplications;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Database\QueryException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Notification::fake();
    Storage::fake('lgu-verification');
});

function applicationLgu(?Province $province = null): Lgu
{
    $region = Region::query()->where('psgc_code', LguApplications::REGION_CODE)->first()
        ?? Region::factory()->create(['psgc_code' => LguApplications::REGION_CODE, 'name' => 'Synthetic NIR']);
    $province ??= Province::factory()->create(['region_id' => $region->id]);

    return Lgu::factory()->create(['province_id' => $province->id]);
}
/** @return array<string,mixed> */
function applicationPayload(Lgu $lgu): array
{
    return ['province_id' => $lgu->province_id, 'lgu_id' => $lgu->id, 'zip_code' => '0600',
        'verification_id' => UploadedFile::fake()->image('officer-id.png'),
        'name' => 'Synthetic applicant', 'email' => 'synthetic.applicant@example.test',
        'password' => 'password', 'password_confirmation' => 'password'];
}
function applicationReviewer(LguApplication $application): OrganizationMembership
{
    return OrganizationMembership::factory()->regionalAdmin($application->lgu->province->region)->create();
}
/** @return array<string,mixed> */
function applicationDecision(string $decision = 'approve'): array
{
    return ['decision' => $decision, 'reason' => 'Synthetic official appointment verified independently.', 'verification_confirmed' => true];
}
function applicationFixture(): LguApplication
{
    return LguApplication::factory()->create(['lgu_id' => applicationLgu()->id]);
}

test('landing page and registration expose official NIR geography and LGU sign in', function () {
    $lgu = applicationLgu();
    Lgu::factory()->create();
    $this->get(route('home'))->assertOk()->assertDontSee('/portal-nirtourism001');
    $this->get(route('register'))->assertOk()->assertInertia(fn (Assert $p) => $p
        ->component('auth/register')->has('provinces', 1)->has('lgus', 1)
        ->where('lgus.0.id', $lgu->id)->where('lgus.0.psgc_code', $lgu->psgc_code)
        ->missing('lgus.0.memberships'));
});

test('LGU approval and email verification are both required to unlock the tourism spot workspace', function () {
    $lgu = applicationLgu();
    $this->post(route('register.store'), applicationPayload($lgu))->assertRedirect(route('register'));
    $user = User::query()->sole();
    $application = LguApplication::query()->sole();
    expect($user->hasVerifiedEmail())->toBeFalse()->and(Hash::check('password', $user->password))->toBeTrue()
        ->and($application->status)->toBe(LguApplicationStatus::Pending)->and($application->user_id)->toBe($user->id)
        ->and($application->zip_code)->toBe('0600');
    Storage::disk('lgu-verification')->assertExists($application->verification_id_path);
    Notification::assertNothingSent();
    $this->assertGuest();
    $this->assertDatabaseCount('organizations', 0)->assertDatabaseCount('organization_memberships', 0);
    $this->assertDatabaseHas('audit_logs', ['action' => 'lgu_application.submitted', 'subject_id' => $application->id]);

    $credentials = ['email' => $user->email, 'password' => 'password'];
    $this->post(route('login.store'), $credentials)->assertSessionHasErrors(['email' => 'Your application is awaiting NIR Tourism approval.']);
    $this->assertGuest();
    $this->get(route('government.lgu-applications.document', $application))->assertRedirect(route('login'));

    $reviewer = applicationReviewer($application);
    $this->post(route('login.store'), ['email' => $reviewer->user->email, 'password' => 'password'])->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->post(route('super-admin.login.store'), ['email' => $reviewer->user->email, 'password' => 'password'])
        ->assertRedirect(route('dashboard', absolute: false))
        ->assertSessionHas('active_membership_id', $reviewer->id);
    $this->get(route('government.lgu-applications.show', $application))->assertInertia(fn (Assert $p) => $p
        ->where('application.has_verification_id', true)->missing('application.verification_id_path'));
    $this->get(route('government.lgu-applications.document', $application))->assertDownload('verification-id.png');
    $this->post(route('government.lgu-applications.review', $application), applicationDecision())->assertRedirect();
    $this->post(route('logout'));

    $this->post(route('super-admin.login.store'), $credentials)->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->post(route('login.store'), $credentials)->assertRedirect(route('dashboard', absolute: false))
        ->assertSessionHas('active_membership_id', $application->fresh()->membership_id);
    $this->assertAuthenticatedAs($user);
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
    $this->get(route('dashboard'))->assertRedirectToRoute('verification.notice');
    $this->get(route('lgu-applications.index'))->assertOk();
    Notification::assertSentTo($user, VerifyEmail::class, function (VerifyEmail $notification) use ($user) {
        $this->get($notification->toMail($user)->actionUrl)->assertRedirectToRoute('dashboard');

        return true;
    });
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
    $this->get(route('catalog.index', 'attraction'))->assertOk();
    $this->postJson(route('catalog.store', 'attraction'), catalogPayload(overrides: ['title' => 'Synthetic waterfall']))->assertRedirect();
    $spot = CatalogListing::query()->sole();
    expect($spot->organization_id)->toBe($application->fresh()->organization_id)
        ->and($spot->lgu_id)->toBe($lgu->id);
    $otherSpot = catalogFixture(tenantMember());
    $this->get(route('catalog.show', $otherSpot))->assertNotFound();
    $this->get(route('catalog.index', 'enterprise'))->assertForbidden();
    $this->get(route('government.lgu-applications.document', $application))->assertForbidden();
});

test('registration requires a ZIP code and a supported verification upload', function () {
    $lgu = applicationLgu();
    $this->post(route('register.store'), [...applicationPayload($lgu), 'zip_code' => '1', 'verification_id' => null])
        ->assertSessionHasErrors(['zip_code', 'verification_id']);
    $this->post(route('register.store'), [...applicationPayload($lgu), 'verification_id' => UploadedFile::fake()->create('wrong.txt', 1, 'text/plain')])
        ->assertSessionHasErrors('verification_id');
    $this->assertDatabaseCount('users', 0);
    expect(Storage::disk('lgu-verification')->allFiles())->toBe([]);
});

test('registration rejects mismatched or foreign geography without leaving a user', function (string $kind) {
    $lgu = applicationLgu();
    $data = applicationPayload($lgu);
    if ($kind === 'mismatch') {
        $data['province_id'] = applicationLgu()->province_id;
    } else {
        $data = applicationPayload(Lgu::factory()->create());
    }
    $this->post(route('register.store'), [...$data,
        'name' => 'Synthetic invalid', 'email' => 'synthetic.invalid@example.test', 'password' => 'password', 'password_confirmation' => 'password'])
        ->assertSessionHasErrors($kind === 'mismatch' ? 'lgu_id' : 'province_id');
    $this->assertDatabaseCount('users', 0)->assertDatabaseCount('lgu_applications', 0);
    Notification::assertNothingSent();
})->with(['mismatch', 'foreign']);

test('LGU registration refuses public privilege fields', function (string $field) {
    $lgu = applicationLgu();
    $this->post(route('register.store'), [...applicationPayload($lgu), $field => '1',
        'name' => 'Synthetic invalid', 'email' => 'synthetic.invalid@example.test', 'password' => 'password', 'password_confirmation' => 'password'])
        ->assertSessionHasErrors($field);
    $this->assertDatabaseCount('users', 0)->assertDatabaseCount('lgu_applications', 0);
})->with(['role', 'status', 'user_id', 'organization_id', 'membership_id', 'approved_by', 'email_verified_at', 'reviewed_by']);

test('pending application uniqueness and review state are enforced in PostgreSQL', function () {
    $app = applicationFixture();
    expect(fn () => DB::transaction(fn () => LguApplication::factory()->create(['user_id' => $app->user_id, 'lgu_id' => $app->lgu_id])))
        ->toThrow(QueryException::class);
    expect(fn () => DB::transaction(fn () => DB::table('lgu_applications')->where('id', $app->id)->update(['status' => 'approved'])))
        ->toThrow(QueryException::class);
    expect(fn () => DB::transaction(fn () => DB::table('lgu_applications')->where('id', $app->id)->update(['status' => 'rejected', 'reviewed_at' => now()])))
        ->toThrow(QueryException::class);
});

test('application history is private to its owner', function () {
    $app = applicationFixture();
    $this->actingAs(User::factory()->create())->get(route('lgu-applications.index'))->assertOk()
        ->assertInertia(fn (Assert $p) => $p->has('applications.data', 0));
    $this->get(route('government.lgu-applications.show', $app))->assertForbidden();
});

test('only NIR regional administrators can open and review the office application queue', function (string $role) {
    $app = applicationFixture();
    $province = $app->lgu->province;
    $member = match ($role) {
        'provincial_admin' => OrganizationMembership::factory()->provincialAdmin($province)->create(),
        'regional_analyst' => tenantMember($role, Organization::factory()->regional($province->region)->create()),
        'provincial_analyst' => tenantMember($role, Organization::factory()->provincial($province)->create()),
        'platform_admin' => platformMember(),
        default => tenantMember($role),
    };
    catalogActAs($member)->get(route('government.lgu-applications.index'))->assertForbidden();
    $this->get(route('government.lgu-applications.show', $app))->assertForbidden();
    $this->post(route('government.lgu-applications.review', $app), applicationDecision())->assertForbidden();
    expect($app->fresh()->status)->toBe(LguApplicationStatus::Pending);
})->with(['provincial_admin', 'regional_analyst', 'provincial_analyst', 'platform_admin', 'lgu_admin', 'lgu_staff']);

test('regional queue and review cannot cross regional boundaries', function () {
    $app = applicationFixture();
    $foreign = LguApplication::factory()->create();
    $reviewer = applicationReviewer($app);
    catalogActAs($reviewer)->get(route('government.lgu-applications.index'))->assertOk()
        ->assertInertia(fn (Assert $p) => $p->has('applications.data', 1)->where('applications.data.0.id', $app->id));
    $this->get(route('government.lgu-applications.show', $foreign))->assertForbidden();
    $this->post(route('government.lgu-applications.review', $foreign), applicationDecision())->assertForbidden();
    expect($foreign->fresh()->status)->toBe(LguApplicationStatus::Pending);
});

test('NIR approval creates one verified office and derived LGU administrator membership with audit history', function () {
    $app = applicationFixture();
    $reviewer = applicationReviewer($app);
    catalogActAs($reviewer)->post(route('government.lgu-applications.review', $app), applicationDecision())->assertRedirect();
    $app->refresh();
    $office = Organization::query()->findOrFail($app->organization_id);
    $member = OrganizationMembership::query()->findOrFail($app->membership_id);
    expect($app->status)->toBe(LguApplicationStatus::Approved)->and($app->reviewed_by)->toBe($reviewer->user_id)
        ->and($app->reviewed_at)->not->toBeNull()->and($office->lgu_id)->toBe($app->lgu_id)
        ->and($office->verification_status->value)->toBe('verified')->and($office->is_active)->toBeTrue()
        ->and($member->role)->toBe(MembershipRole::LguAdmin)->and($member->user_id)->toBe($app->user_id)
        ->and($member->lgu_id)->toBe($app->lgu_id)->and($member->approved_by)->toBe($reviewer->user_id);
    $this->assertDatabaseHas('audit_logs', ['action' => 'lgu_application.approved', 'actor_id' => $reviewer->user_id, 'subject_id' => $app->id]);
    catalogActAs($member)->get(route('catalog.index', 'attraction'))->assertOk();
    $this->get(route('lgu-applications.index'))->assertInertia(fn (Assert $p) => $p
        ->where('applications.data.0.status', 'approved')->where('applications.data.0.review_reason', applicationDecision()['reason']));
});

test('inactive or changed-email applicants cannot be approved', function (string $state) {
    $app = applicationFixture();
    $reviewer = applicationReviewer($app);
    if ($state === 'suspended') {
        $app->user->forceFill(['status' => 'suspended'])->save();
    }
    if ($state === 'changed') {
        $app->user->forceFill(['email' => 'synthetic.changed@example.test'])->save();
    }
    catalogActAs($reviewer)->post(route('government.lgu-applications.review', $app), applicationDecision())->assertSessionHasErrors('decision');
    expect($app->fresh()->status)->toBe(LguApplicationStatus::Pending);
    $this->assertDatabaseCount('organization_memberships', 1)->assertDatabaseCount('organizations', 1);
})->with(['suspended', 'changed']);

test('office authority confirmation and a meaningful review reason are mandatory', function (array $override, string $error) {
    $app = applicationFixture();
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app),
        [...applicationDecision(), ...$override])->assertSessionHasErrors($error);
    expect($app->fresh()->status)->toBe(LguApplicationStatus::Pending);
})->with([
    'unconfirmed' => [['verification_confirmed' => false], 'verification_confirmed'],
    'missing reason' => [['reason' => ''], 'reason'],
    'role injection' => [['role' => 'regional_admin'], 'role'],
    'scope injection' => [['lgu_id' => 999], 'lgu_id'],
]);

test('NIR rejection preserves the reason and denies LGU sign in', function () {
    $app = applicationFixture();
    $user = $app->user;
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app),
        ['decision' => 'reject', 'reason' => 'Synthetic office authority could not be confirmed.'])->assertRedirect();
    expect($app->fresh()->status)->toBe(LguApplicationStatus::Rejected)->and($app->fresh()->membership_id)->toBeNull();
    $this->post(route('logout'));
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->assertDatabaseHas('audit_logs', ['action' => 'lgu_application.rejected', 'subject_id' => $app->id]);
});

test('repeated approval cannot create another membership or replace the original decision', function () {
    $app = applicationFixture();
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app), applicationDecision())->assertRedirect();
    $original = $app->fresh()->getAttributes();
    $this->post(route('government.lgu-applications.review', $app), applicationDecision('reject'))->assertSessionHasErrors('decision');
    expect($app->fresh()->getAttributes())->toBe($original);
    $this->assertDatabaseCount('organization_memberships', 2);
    expect(AuditLog::query()->where('action', 'lgu_application.approved')->count())->toBe(1);
});

test('competing claims reuse one office and the second applicant only receives staff access', function () {
    $app = applicationFixture();
    $second = LguApplication::factory()->create(['lgu_id' => $app->lgu_id]);
    $reviewer = applicationReviewer($app);
    catalogActAs($reviewer)->post(route('government.lgu-applications.review', $app), applicationDecision())->assertRedirect();
    $this->post(route('government.lgu-applications.review', $second), applicationDecision())->assertRedirect();
    expect($app->fresh()->organization_id)->toBe($second->fresh()->organization_id)
        ->and(OrganizationMembership::query()->findOrFail($second->fresh()->membership_id)->role)->toBe(MembershipRole::LguStaff);
    expect(Organization::query()->where('type', 'lgu')->where('lgu_id', $app->lgu_id)->count())->toBe(1);
});

test('existing office details and administrator membership remain unchanged on staff application approval', function () {
    $app = applicationFixture();
    $office = Organization::factory()->create(['lgu_id' => $app->lgu_id]);
    $existingAdmin = tenantMember('lgu_admin', $office);
    $snapshot = $office->fresh()->getAttributes();
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app), applicationDecision())->assertRedirect();
    expect($office->fresh()->getAttributes())->toBe($snapshot)->and($existingAdmin->fresh()->role)->toBe(MembershipRole::LguAdmin)
        ->and(OrganizationMembership::query()->findOrFail($app->fresh()->membership_id)->role)->toBe(MembershipRole::LguStaff);
});

test('the first approved account can administer an existing office without an assigned administrator', function () {
    $app = applicationFixture();
    $office = Organization::factory()->create(['lgu_id' => $app->lgu_id]);
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app), applicationDecision())->assertRedirect();
    expect($app->fresh()->organization_id)->toBe($office->id)
        ->and(OrganizationMembership::query()->findOrFail($app->fresh()->membership_id)->role)->toBe(MembershipRole::LguAdmin);
});

test('public sign in cannot activate a regional membership on a dual-role account', function () {
    $lgu = tenantMember();
    $region = $lgu->organization->lgu->province->region;
    $region->update(['psgc_code' => LguApplications::REGION_CODE]);
    $regional = OrganizationMembership::factory()->regionalAdmin($region)->create(['user_id' => $lgu->user_id]);
    $this->post(route('login.store'), ['email' => $lgu->user->email, 'password' => 'password'])->assertRedirect();
    $this->post(route('workspace.context.store'), ['membership_id' => $regional->id])->assertNotFound();
    $this->get(route('government.lgu-applications.index'))->assertForbidden();
});

test('unavailable existing offices cannot be reactivated through an application', function (array $state) {
    $app = applicationFixture();
    $office = Organization::factory()->create(['lgu_id' => $app->lgu_id, ...$state]);
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app), applicationDecision())->assertSessionHasErrors('decision');
    expect($office->fresh()->is_active)->toBe($office->is_active)->and($office->fresh()->verification_status)->toBe($office->verification_status)
        ->and($app->fresh()->status)->toBe(LguApplicationStatus::Pending);
})->with([[['is_active' => false]], [['verification_status' => 'pending']]]);

test('existing assignments cannot be restored or elevated through a pending public claim', function (string $status) {
    $app = applicationFixture();
    $office = Organization::factory()->create(['lgu_id' => $app->lgu_id]);
    $member = OrganizationMembership::factory()->create(['organization_id' => $office->id, 'lgu_id' => $app->lgu_id,
        'user_id' => $app->user_id, 'role' => 'lgu_staff', 'status' => $status]);
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app), applicationDecision())->assertSessionHasErrors('decision');
    expect($member->fresh()->status->value)->toBe($status)->and($member->fresh()->role)->toBe(MembershipRole::LguStaff);
})->with(['approved', 'pending', 'rejected', 'suspended']);

test('regional applicant cannot approve their own LGU claim', function () {
    $app = applicationFixture();
    $member = OrganizationMembership::factory()->regionalAdmin($app->lgu->province->region)->create(['user_id' => $app->user_id]);
    catalogActAs($member)->get(route('government.lgu-applications.show', $app))->assertForbidden();
    $this->post(route('government.lgu-applications.review', $app), applicationDecision())->assertForbidden();
});

test('NIR review includes independent cities without enabling provincial approval', function () {
    $app = applicationFixture();
    $app->lgu->update(['classification' => 'highly_urbanized_city', 'independent_admin_status' => true]);
    catalogActAs(OrganizationMembership::factory()->provincialAdmin($app->lgu->province)->create())
        ->post(route('government.lgu-applications.review', $app), applicationDecision())->assertForbidden();
    catalogActAs(applicationReviewer($app))->post(route('government.lgu-applications.review', $app), applicationDecision())->assertRedirect();
    expect($app->fresh()->status)->toBe(LguApplicationStatus::Approved);
});

test('review permissions are rechecked after reviewer membership or organization suspension', function (string $scope) {
    $app = applicationFixture();
    $reviewer = applicationReviewer($app);
    if ($scope === 'membership') {
        $reviewer->update(['status' => 'suspended']);
    } else {
        $reviewer->organization->update(['is_active' => false]);
    }
    catalogActAs($reviewer)->post(route('government.lgu-applications.review', $app), applicationDecision())->assertForbidden();
})->with(['membership', 'organization']);

test('approval rolls back office membership and decision when its audit write fails', function () {
    $app = applicationFixture();
    $reviewer = applicationReviewer($app);
    $this->partialMock(Audit::class, function ($mock) {
        $mock->shouldReceive('record')->withArgs(fn ($actor, $action) => $action === 'lgu_application.approved')
            ->once()->andThrow(new RuntimeException('Synthetic audit failure'));
    });
    $this->withoutExceptionHandling();
    expect(fn () => catalogActAs($reviewer)->post(route('government.lgu-applications.review', $app), applicationDecision()))
        ->toThrow(RuntimeException::class, 'Synthetic audit failure');
    expect($app->fresh()->status)->toBe(LguApplicationStatus::Pending);
    $this->assertDatabaseCount('organizations', 1)->assertDatabaseCount('organization_memberships', 1);
    $this->assertDatabaseMissing('audit_logs', ['action' => 'organization.created']);
});

test('application submission failure rolls back the identity and deletes the uploaded file', function () {
    $lgu = applicationLgu();
    $this->partialMock(Audit::class, fn ($mock) => $mock->shouldReceive('record')->once()->andThrow(new RuntimeException('Synthetic submission failure')));
    $this->withoutExceptionHandling();
    expect(fn () => $this->post(route('register.store'), [...applicationPayload($lgu),
        'name' => 'Synthetic invalid', 'email' => 'synthetic.invalid@example.test', 'password' => 'password', 'password_confirmation' => 'password']))
        ->toThrow(RuntimeException::class);
    $this->assertDatabaseCount('users', 0)->assertDatabaseCount('lgu_applications', 0);
    expect(Storage::disk('lgu-verification')->allFiles())->toBe([]);
    Notification::assertNothingSent();
});

test('application routes require authentication and submissions are throttled', function () {
    $this->get(route('lgu-applications.index'))->assertRedirect(route('login'));
    $lgu = applicationLgu();
    for ($i = 0; $i < 5; $i++) {
        $this->post(route('register.store'), [])->assertSessionHasErrors('lgu_id');
    }
    $this->post(route('register.store'), applicationPayload($lgu))->assertStatus(429);
});

test('account deletion cleans up its office applications without removing review audit history', function () {
    $app = applicationFixture();
    $reviewer = applicationReviewer($app);
    catalogActAs($reviewer)->post(route('government.lgu-applications.review', $app), applicationDecision('reject'))->assertRedirect();
    $this->actingAs($app->user)->delete(route('profile.destroy'), ['password' => 'password'])->assertRedirect('/');
    $this->assertDatabaseCount('lgu_applications', 0);
    $this->assertDatabaseHas('audit_logs', ['action' => 'lgu_application.rejected', 'subject_id' => $app->id]);
});
