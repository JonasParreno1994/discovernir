<?php

use App\Broadcasting\EnterpriseReservationsChannel;
use App\Broadcasting\TouristReservationsChannel;
use App\Enums\EnterpriseApplicationStatus as Status;
use App\Events\ReservationUpdated;
use App\Models\Barangay;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\EnterpriseApplication;
use App\Models\EnterpriseOffer;
use App\Models\EnterprisePagePhoto;
use App\Models\EnterpriseReservation;
use App\Models\Lgu;
use App\Models\MobileEnterpriseSession;
use App\Models\MobileTouristSession;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\Region;
use App\Models\TouristVisit;
use App\Models\User;
use App\Notifications\VerifyMobileEnterpriseEmail;
use App\Services\EnterpriseApplications;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Fortify;

function enterpriseTestOffice(string $name = 'Hinoba-an'): OrganizationMembership
{
    $region = Region::query()->where('psgc_code', '1800000000')->first() ?? Region::factory()->create(['psgc_code' => '1800000000']);
    $province = Province::factory()->for($region)->create(['name' => 'Negros Occidental']);
    $lgu = Lgu::factory()->for($province)->create(['name' => $name]);

    return tenantMember('lgu_admin', Organization::factory()->for($lgu)->create());
}

function enterpriseTestPayload(OrganizationMembership $office): array
{
    $lgu = $office->organization->lgu;
    $barangay = Barangay::factory()->for($lgu)->create();
    $category = CatalogCategory::factory()->create(['kind' => 'enterprise']);

    return ['province_id' => $lgu->province_id, 'lgu_id' => $lgu->id, 'barangay_id' => $barangay->id, 'category_id' => $category->id,
        'legal_name' => 'Sample Coast Hospitality', 'trade_name' => 'Hinoba-an Coastal Haven Resort', 'establishment_type' => 'Resort',
        'address' => 'Demo Coastal Road', 'business_email' => 'coastal-haven@example.invalid',
        'representative_name' => 'Sample Resort Representative', 'representative_position' => 'Resort manager',
        'representative_phone' => '00000000000', 'authorized' => true];
}

function enterpriseTestPermit(): array
{
    return ['permit_number' => 'DEMO-RESORT-001', 'permit_expires_on' => today()->addYear()->toDateString(),
        'permit_document' => UploadedFile::fake()->create('sample.pdf', 20, 'application/pdf')];
}

function enterpriseTestDecision(EnterpriseApplication $application, string $decision, array $extra = []): array
{
    return [...['version' => $application->version, 'decision' => $decision, 'reason' => 'Synthetic reviewer decision for this test.'], ...$extra];
}

function enterpriseTestChecks(): array
{
    return ['location_checked' => true, 'permit_checked' => true, 'representative_checked' => true];
}

test('native enterprise registration shares the website application and evidence lifecycle', function () {
    Storage::fake(EnterpriseApplications::DISK);
    Notification::fake();
    $office = enterpriseTestOffice();
    $payload = enterpriseTestPayload($office);
    $password = 'SafeNativeEnterprisePassword27!';
    $credentials = ['email' => 'NativeEnterprise@example.invalid', 'password' => $password, 'password_confirmation' => $password];

    $this->getJson(route('mobile.enterprise.registration'))->assertOk()->assertJsonStructure(['provinces', 'lgus', 'barangays', 'categories', 'passwordRules']);
    $this->getJson(route('mobile.enterprise.applications.index'))->assertUnauthorized();
    $this->postJson(route('mobile.enterprise.register'), [...$payload, ...$credentials])
        ->assertUnprocessable()->assertJsonValidationErrors('permit_document');
    $signup = $this->postJson(route('mobile.enterprise.register'), [...$payload, ...$credentials, ...enterpriseTestPermit()])
        ->assertCreated()->assertHeader('Cache-Control', 'no-store, private')->assertJsonPath('user.email', 'nativeenterprise@example.invalid')
        ->assertJsonPath('user.email_verified', false);
    $token = $signup->json('token');
    expect(MobileEnterpriseSession::query()->sole()->token_hash)->toBe(hash('sha256', $token));
    $this->assertGuest();

    $application = EnterpriseApplication::query()->sole();
    $user = $application->applicant;
    $this->withToken($token)->getJson(route('mobile.enterprise.applications.index'))->assertOk()
        ->assertJsonPath('applications.data.0.reference', $application->reference)->assertJsonPath('workspaces', [])
        ->assertJsonPath('canRegister', false);
    $this->getJson(route('mobile.enterprise.workspace'))->assertForbidden();
    $this->getJson(route('mobile.tourist.account'))->assertUnauthorized();
    $this->getJson(route('mobile.enterprise.applications.show', $application))->assertOk()
        ->assertJsonPath('application.status', 'pending')->assertJsonPath('canOpenWorkspace', false)
        ->assertJsonMissingPath('application.permit_path');
    $this->getJson(route('mobile.enterprise.applications.document', [$application, 'permit']))->assertOk()
        ->assertHeader('Content-Type', 'application/pdf');
    $this->getJson(route('mobile.enterprise.applications.edit', $application))->assertForbidden();
    $this->withToken(MobileEnterpriseSession::issueFor(User::factory()->create()))
        ->getJson(route('mobile.enterprise.applications.document', [$application, 'permit']))->assertForbidden();

    $link = Notification::sent($user, VerifyMobileEnterpriseEmail::class)->sole()->toMail($user)->actionUrl;
    $this->flushHeaders()->get($link)->assertOk()->assertSee('Verify email');
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
    $this->post($link)->assertOk()->assertSee('Email verified');
    $this->withToken($token)->getJson(route('mobile.enterprise.applications.index'))->assertOk()->assertJsonPath('user.email_verified', true);

    catalogActAs($office)->withSession(['tourism_portal' => 'lgu'])->post(route('enterprise-reviews.decide', $application),
        enterpriseTestDecision($application, 'request_corrections'))->assertRedirect();
    $application->refresh();
    $this->withToken($token)->getJson(route('mobile.enterprise.applications.edit', $application))->assertOk()
        ->assertJsonPath('application.version', $application->version)->assertJsonPath('application.status', 'corrections_requested');
    unset($payload['province_id'], $payload['lgu_id']);
    $this->postJson(route('mobile.enterprise.applications.update', $application), [
        ...$payload, 'trade_name' => 'Mobile Coastal Haven', 'version' => $application->version,
        'permit_number' => $application->permit_number, 'permit_expires_on' => $application->permit_expires_on->toDateString(),
    ])->assertOk()->assertJsonPath('application.trade_name', 'Mobile Coastal Haven')
        ->assertJsonPath('history.0.action', 'resubmitted');
    $this->deleteJson(route('mobile.enterprise.logout'))->assertNoContent();
    $this->getJson(route('mobile.enterprise.applications.index'))->assertUnauthorized();
    $this->postJson(route('mobile.enterprise.login'), ['email' => $user->email, 'password' => $password])
        ->assertOk()->assertJsonPath('user.email_verified', true);
});

test('native enterprise login honors two factor prompts and invalidates sessions after a password reset', function () {
    $user = User::factory()->create();
    $user->forceFill([
        'two_factor_secret' => Fortify::currentEncrypter()->encrypt('JBSWY3DPEHPK3PXP'),
        'two_factor_recovery_codes' => Fortify::currentEncrypter()->encrypt(json_encode(['enterprise-recovery'])),
        'two_factor_confirmed_at' => now(),
    ])->save();
    $credentials = ['email' => $user->email, 'password' => 'password'];
    $this->postJson(route('mobile.enterprise.login'), $credentials)->assertUnprocessable()->assertJsonValidationErrors('code');
    $token = $this->postJson(route('mobile.enterprise.login'), [...$credentials, 'recovery_code' => 'enterprise-recovery'])->assertOk()->json('token');

    $password = 'ChangedEnterprisePassword27!';
    $resetToken = Password::broker(config('fortify.passwords'))->createToken($user);
    $this->postJson(route('mobile.enterprise.reset-password'), [
        'email' => $user->email, 'token' => $resetToken, 'password' => $password, 'password_confirmation' => $password,
    ])->assertNoContent();
    $this->withToken($token)->getJson(route('mobile.enterprise.applications.index'))->assertUnauthorized();
});

test('native enterprise legacy owners discover their workspace and manage members under the web rules', function () {
    Notification::fake();
    $legacy = Organization::factory()->create(['type' => 'enterprise']);
    $owner = tenantMember('enterprise_owner', $legacy);
    $staff = tenantMember('enterprise_staff', $legacy);
    $outsider = tenantMember('enterprise_staff', Organization::factory()->create(['type' => 'enterprise']));
    $invite = OrganizationInvitation::factory()->for($legacy)->create(['role' => 'enterprise_staff']);
    $token = MobileEnterpriseSession::issueFor($owner->user);
    $staffToken = MobileEnterpriseSession::issueFor($staff->user);

    $this->withToken($token)->getJson(route('mobile.enterprise.applications.index'))->assertOk()
        ->assertJsonPath('applications.data', [])->assertJsonPath('workspaces.0.id', $legacy->id);
    $this->getJson(route('mobile.enterprise.workspace'))->assertOk()
        ->assertJsonPath('canManageMembers', true)->assertJsonPath('canManage', false);
    $this->getJson(route('mobile.enterprise.members.index'))->assertOk()
        ->assertJsonPath('memberships.data.0.canEdit', false)->assertJsonPath('memberships.data.1.canEdit', true)
        ->assertJsonPath('roles', ['enterprise_staff'])->assertJsonPath('canInvite', false)
        ->assertJsonPath('invitations.0.id', $invite->id)->assertJsonMissingPath('invitations.0.token_hash');
    $this->patchJson(route('mobile.enterprise.memberships.update', $outsider), ['role' => 'enterprise_staff', 'status' => 'suspended'])->assertForbidden();
    $this->patchJson(route('mobile.enterprise.memberships.update', $owner), ['role' => 'enterprise_staff', 'status' => 'suspended'])->assertForbidden();
    $this->patchJson(route('mobile.enterprise.memberships.update', $staff), ['role' => 'enterprise_staff', 'status' => 'approved'])->assertUnprocessable();

    $this->withToken($staffToken)->getJson(route('mobile.enterprise.workspace'))->assertOk()->assertJsonPath('canManageMembers', false);
    $this->getJson(route('mobile.enterprise.members.index'))->assertForbidden();
    $this->withToken($token)->patchJson(route('mobile.enterprise.memberships.update', $staff), [
        'role' => 'enterprise_staff', 'status' => 'suspended',
    ])->assertNoContent();
    $this->assertDatabaseHas('organization_memberships', ['id' => $staff->id, 'status' => 'suspended']);
    $this->withToken($staffToken)->getJson(route('mobile.enterprise.workspace'))->assertUnauthorized();
    $this->withToken($token)->deleteJson(route('mobile.enterprise.invitations.revoke', $invite))->assertNoContent();
    expect($invite->fresh()->revoked_at)->not->toBeNull();
    Notification::assertNothingSent();
});

test('an enterprise application protects its category from deletion and allows deactivation', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $office = enterpriseTestOffice();
    $payload = enterpriseTestPayload($office);
    $this->actingAs(User::factory()->create())->post(route('enterprise.store'), [...$payload, ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    $category = $application->category;
    $admin = OrganizationMembership::factory()->regionalAdmin($office->organization->lgu->province->region)->create();

    catalogActAs($admin)->get(route('catalog-categories.index', ['kind' => 'enterprise']))
        ->assertInertia(fn (Assert $page) => $page->where('categories.data.0.enterprise_applications_exists', true));
    $this->deleteJson(route('catalog-categories.destroy', $category))->assertUnprocessable()->assertJsonValidationErrors('category');
    $this->patchJson(route('catalog-categories.update', $category), ['name' => $category->name, 'is_active' => false])->assertRedirect();
    expect($category->fresh()->is_active)->toBeFalse()->and($application->fresh()->category_id)->toBe($category->id);
});

test('the public location picker returns the outline for the selected NIR LGU', function () {
    $hinobaan = enterpriseTestOffice();
    $hinobaan->organization->lgu->update(['psgc_code' => '1804512000']);
    $bago = enterpriseTestOffice('City of Bago');
    $bago->organization->lgu->update(['psgc_code' => '1804502000']);
    $outsideRegion = Lgu::factory()->create();

    $this->getJson(route('enterprise.location', $hinobaan->organization->lgu))
        ->assertOk()
        ->assertJsonPath('name', 'Hinoba-an')
        ->assertJsonPath('boundary.type', 'MultiPolygon');
    $this->getJson(route('enterprise.location', $bago->organization->lgu))
        ->assertOk()
        ->assertJsonPath('name', 'City of Bago')
        ->assertJsonPath('boundary.type', 'Polygon');
    $this->getJson(route('enterprise.location', $outsideRegion))->assertNotFound();
});

test('enterprise registration submits account and application details together for LGU review', function () {
    Notification::fake();
    Storage::fake(EnterpriseApplications::DISK);
    $office = enterpriseTestOffice();
    $payload = enterpriseTestPayload($office);
    $credentials = ['email' => 'resort@example.invalid', 'password' => 'SafeSamplePassword27!',
        'password_confirmation' => 'SafeSamplePassword27!'];
    $this->get(route('enterprise.home'))->assertRedirectToRoute('enterprise.account');
    $this->get(route('enterprise.index'))->assertRedirectToRoute('enterprise.sign-in');
    $this->get(route('enterprise.account'))->assertInertia(fn (Assert $page) => $page->component('enterprise/account')
        ->has('lgus', 1)->has('barangays', 1)->has('categories', 1)->has('passwordRules'));
    $this->postJson(route('enterprise.register'), [...$payload, ...$credentials])
        ->assertUnprocessable()->assertJsonValidationErrors(['permit_number', 'permit_expires_on', 'permit_document']);
    $this->assertDatabaseMissing('users', ['email' => $credentials['email']]);
    $this->postJson(route('enterprise.register'), [...$payload, ...$credentials, ...enterpriseTestPermit(), 'latitude' => '9.6000000'])
        ->assertUnprocessable()->assertJsonValidationErrors('longitude');
    $response = $this->post(route('enterprise.register'), [...$payload, ...$credentials, ...enterpriseTestPermit(),
        'latitude' => '9.6001234', 'longitude' => '122.5001234']);
    $application = EnterpriseApplication::query()->sole();
    $response->assertRedirectToRoute('verification.notice');
    $user = User::query()->where('email', 'resort@example.invalid')->firstOrFail();
    Notification::assertSentTo($user, VerifyEmail::class);
    $this->assertAuthenticatedAs($user);
    expect($user->hasVerifiedEmail())->toBeFalse()
        ->and($application->user_id)->toBe($user->id)
        ->and($application->status)->toBe(Status::Pending)
        ->and($application->latitude)->toBe('9.6001234')
        ->and($application->longitude)->toBe('122.5001234');
    $this->get(route('enterprise.show', $application))->assertOk();
    $this->get(route('dashboard'))->assertRedirectToRoute('enterprise.index');
    $this->postJson(route('enterprise.workspace', $application))->assertForbidden();

    $this->post(route('logout'))->assertRedirect();
    $this->get(route('enterprise.sign-in'))->assertInertia(fn (Assert $page) => $page->component('enterprise/login')
        ->has('display')->missing('passwordRules'));
    $this->post(route('enterprise.login'), ['email' => $user->email, 'password' => 'incorrect'])
        ->assertRedirectToRoute('enterprise.sign-in')->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->post(route('enterprise.login'), ['email' => $user->email, 'password' => 'SafeSamplePassword27!'])
        ->assertRedirectToRoute('enterprise.index');
    $this->get(route('enterprise.create'))->assertForbidden();
    $this->get(route('enterprise.index'))->assertInertia(fn (Assert $page) => $page->where('canRegister', false));
    $this->get(route('catalog.index', 'enterprise'))->assertForbidden();
    catalogActAs($office)->withSession(['tourism_portal' => 'lgu'])->get(route('enterprise-reviews.queue'))
        ->assertInertia(fn (Assert $page) => $page->where('applications.data.0.reference', $application->reference));
    $this->get(route('enterprise-reviews.show', $application))->assertInertia(fn (Assert $page) => $page
        ->where('application.latitude', '9.6001234')->where('application.longitude', '122.5001234'));
});

test('the establishment LGU owns the application and only its administrator can review or download evidence', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $owner = User::factory()->create();
    $hinobaan = enterpriseTestOffice();
    $sipalay = enterpriseTestOffice('City of Sipalay');
    $payload = enterpriseTestPayload($hinobaan);
    $this->actingAs($owner)->postJson(route('enterprise.store'), [...$payload, 'lgu_id' => $sipalay->organization->lgu_id])
        ->assertUnprocessable()->assertJsonValidationErrors(['lgu_id', 'barangay_id']);
    $this->postJson(route('enterprise.store'), [...$payload, ...enterpriseTestPermit(),
        'permit_document' => UploadedFile::fake()->create('permit.pdf', 4096, 'application/pdf'),
        'authorization_document' => UploadedFile::fake()->create('authorization.pdf', 4096, 'application/pdf'),
    ])->assertUnprocessable()->assertJsonValidationErrors('authorization_document');
    $this->post(route('enterprise.store'), [...$payload, ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    Storage::disk(EnterpriseApplications::DISK)->assertExists($application->permit_path);
    $this->get(route('enterprise.show', $application))
        ->assertInertia(fn (Assert $page) => $page->where('application.lgu', 'Hinoba-an')->missing('application.permit_path'));
    $this->get(route('enterprise.document', [$application, 'permit']))->assertDownload('permit.pdf');

    catalogActAs($sipalay)->withSession(['tourism_portal' => 'lgu'])->get(route('enterprise-reviews.queue'))
        ->assertInertia(fn (Assert $page) => $page->has('applications.data', 0));
    $this->getJson(route('enterprise-reviews.show', $application))->assertForbidden();
    $this->getJson(route('enterprise-reviews.document', [$application, 'permit']))->assertForbidden();
    $this->getJson(route('enterprise.document', [$application, 'permit']))->assertForbidden();
    $this->postJson(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertForbidden();

    $staff = tenantMember('lgu_staff', $hinobaan->organization);
    catalogActAs($staff)->getJson(route('enterprise-reviews.queue'))->assertForbidden();
    catalogActAs($hinobaan)->get(route('enterprise-reviews.queue'))->assertInertia(fn (Assert $page) => $page->has('applications.data', 1)->where('applications.data.0.reference', $application->reference));
    $this->get(route('enterprise-reviews.document', [$application, 'permit']))->assertDownload('permit.pdf');

    $branch = enterpriseTestPayload($sipalay);
    $this->actingAs($owner)->postJson(route('enterprise.store'), [...$branch, ...enterpriseTestPermit()])
        ->assertUnprocessable()->assertJsonValidationErrors('trade_name');
    $this->actingAs(User::factory()->create())->post(route('enterprise.store'), [...$branch, ...enterpriseTestPermit()])->assertRedirect();
    $secondBranch = EnterpriseApplication::query()->whereKeyNot($application->id)->sole();
    catalogActAs($sipalay)->get(route('enterprise-reviews.queue'))->assertInertia(fn (Assert $page) => $page
        ->has('applications.data', 1)->where('applications.data.0.reference', $secondBranch->reference));
    catalogActAs($hinobaan)->getJson(route('enterprise-reviews.show', $secondBranch))->assertForbidden();
});

test('approved enterprises publish bookable offers and confirm only available units for the requested days', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $owner = User::factory()->create();
    $office = enterpriseTestOffice();
    $offerData = ['name' => 'Deluxe Room', 'kind' => 'nightly', 'price' => '1200.50', 'capacity' => 2, 'units' => 1, 'is_active' => true];
    $this->actingAs($owner)->postJson(route('enterprise.offers.store'), $offerData)->assertForbidden();
    $this->post(route('enterprise.store'), [...enterpriseTestPayload($office), ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    catalogActAs($office);
    $this->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application->refresh(), 'approve'))->assertRedirect();
    $this->actingAs($owner)->post(route('enterprise.workspace', $application))->assertRedirect();
    $this->post(route('enterprise.offers.store'), [
        ...$offerData, 'bed_setup' => '1 queen bed', 'area_sqm' => 24, 'amenities' => 'Wi-Fi and private bathroom',
        'photos' => [UploadedFile::fake()->image('room.jpg', 100, 80), UploadedFile::fake()->image('bathroom.png', 100, 80)],
    ])->assertRedirect()->assertSessionHasNoErrors();
    $offer = EnterpriseOffer::query()->sole();
    [$cover, $bathroom] = $offer->photos()->get()->all();
    $this->get(route('enterprise.offers.index'))->assertInertia(fn (Assert $page) => $page
        ->where('offers.data.0.name', 'Deluxe Room')->where('tenancy.canManageEnterpriseOffers', true)
        ->where('offers.data.0.bed_setup', '1 queen bed')->has('offers.data.0.photos', 2)->missing('offers.data.0.photos.0.jpeg'));
    $this->get(route('enterprise.offers.photo', $cover))->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->get(route('catalog.index', 'enterprise'))->assertInertia(fn (Assert $page) => $page
        ->where('enterpriseCatalog', null));

    $this->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise'))->assertRedirect();
    $listing = CatalogListing::query()->sole();
    $business = route('tourism.business', $listing->slug);
    $publicPhoto = route('tourism.offer-photo', ['slug' => $listing->slug, 'photo' => $cover->id]);
    $this->get($business)->assertNotFound();
    $this->get($publicPhoto)->assertNotFound();
    $ownerMembership = $application->fresh()->organization->memberships()->sole();
    $this->withSession(['tourism_portal' => null]);

    $touristA = User::factory()->create();
    $touristA->touristProfile()->create();
    $touristB = User::factory()->create();
    $touristB->touristProfile()->create();
    $start = today('Asia/Manila')->addDays(2);
    $dates = ['starts_on' => $start->toDateString(), 'ends_on' => $start->copy()->addDays(2)->toDateString()];
    $request = ['offer_id' => $offer->id, ...$dates, 'units' => 1, 'guests' => 2];
    $profile = route('tourism.enterprise-profile', $application);
    $profileReserve = route('tourism.profile-reserve', $application);
    $profilePhoto = route('tourism.profile-offer-photo', [$application, $cover->id]);
    $this->actingAs($touristA)->get($profile)->assertInertia(fn (Assert $page) => $page
        ->where('offers.0.name', 'Deluxe Room')->where('offers.0.photos.0.url', $profilePhoto)
        ->where('reservationUrl', $profileReserve)->where('canReserve', true));
    $this->get($profilePhoto)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->post($profileReserve, $request)->assertRedirectToRoute('tourist.reservations.index');
    $first = EnterpriseReservation::query()->sole();

    catalogPublish($listing, $ownerMembership, $office);
    $this->get($profile)->assertRedirect($business);
    $reserve = route('tourism.reserve', $listing->slug);
    $this->actingAs($touristA)->get($business)->assertInertia(fn (Assert $page) => $page
        ->where('canReserve', true)->where('offers.0.name', 'Deluxe Room')->where('offers.0.area_sqm', 24)
        ->where('offers.0.amenities', 'Wi-Fi and private bathroom')->where('offers.0.photos.0.url', $publicPhoto));
    $this->get($publicPhoto)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->postJson($reserve, [...$request, 'guests' => 3])->assertUnprocessable()->assertJsonValidationErrors('guests');
    expect($first->total)->toBe('2401.00')->and($first->status)->toBe('pending');
    $this->actingAs($touristB)->patchJson(route('tourist.reservations.cancel', $first))->assertNotFound();
    $this->post($reserve, $request)->assertRedirect();
    $second = EnterpriseReservation::query()->whereKeyNot($first->id)->sole();

    catalogActAs($office)->patchJson(route('enterprise.offers.decide', $first), ['status' => 'confirmed'])->assertForbidden();
    catalogActAs($ownerMembership)->get(route('enterprise.offers.index'))->assertInertia(fn (Assert $page) => $page
        ->where('pendingReservations', 2));
    $this->patch(route('enterprise.offers.decide', $first), ['status' => 'confirmed'])->assertRedirect();
    $this->get(route('enterprise.offers.index', ['section' => 'reservations']))->assertInertia(fn (Assert $page) => $page
        ->where('pendingReservations', 1));
    $this->patchJson(route('enterprise.offers.decide', $second), ['status' => 'confirmed'])
        ->assertUnprocessable()->assertJsonValidationErrors('units');
    $this->actingAs($touristA)->get(route('tourist.reservations.index'))->assertInertia(fn (Assert $page) => $page
        ->has('reservations.data', 1)->where('reservations.data.0.status', 'confirmed'));
    $this->patch(route('tourist.reservations.cancel', $first))->assertRedirect();
    catalogActAs($ownerMembership)->patch(route('enterprise.offers.decide', $second), ['status' => 'confirmed'])->assertRedirect();
    expect($second->fresh()->status)->toBe('confirmed');

    $this->post(route('enterprise.offers.store'), [...$offerData, 'name' => 'Pool day pass', 'kind' => 'day_use', 'price' => '350.00'])->assertRedirect();
    $dayPass = EnterpriseOffer::query()->where('kind', 'day_use')->sole();
    $this->actingAs($touristB)->post($reserve, [
        'offer_id' => $dayPass->id, 'starts_on' => $start->toDateString(), 'units' => 1, 'guests' => 2,
    ])->assertRedirectToRoute('tourist.reservations.index');
    $dayReservation = $dayPass->reservations()->sole();
    expect($dayReservation->total)->toBe('350.00')
        ->and($dayReservation->ends_on->toDateString())->toBe($start->copy()->addDay()->toDateString());

    $this->getJson(route('mobile.tourist.businesses.offers', $listing->slug))->assertOk()
        ->assertJsonPath('offers.0.name', 'Deluxe Room')->assertJsonPath('offers.0.photos.0', $publicPhoto);
    $nativeBooking = route('mobile.tourist.businesses.reserve', $listing->slug);
    $nativeRequest = ['offer_id' => $dayPass->id, 'starts_on' => $start->copy()->addDays(4)->toDateString(), 'units' => 1, 'guests' => 2];
    $this->postJson($nativeBooking, $nativeRequest)->assertUnauthorized();
    $this->withToken(MobileTouristSession::issueFor($touristB))->postJson($nativeBooking, $nativeRequest)->assertNoContent();
    $nativeReservation = $dayPass->reservations()->whereKeyNot($dayReservation->id)->sole();
    $this->getJson(route('mobile.tourist.reservations'))->assertOk()
        ->assertJsonPath('reservations.data.0.reference', $nativeReservation->reference)->assertJsonPath('reservations.data.0.can_cancel', true);
    $this->patchJson(route('mobile.tourist.reservations.cancel', $nativeReservation))->assertNoContent();
    expect($nativeReservation->fresh()->status)->toBe('cancelled');
    $this->flushHeaders();

    catalogActAs($ownerMembership)->post(route('enterprise.offers.update', $offer), [
        ...$offerData, '_method' => 'PATCH', 'remove_photos' => [$bathroom->id], 'is_active' => false,
        'photos' => [UploadedFile::fake()->image('updated-bathroom.jpg', 100, 80)],
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect($offer->photos()->count())->toBe(2);
    $this->assertModelMissing($bathroom);
    $this->get($publicPhoto)->assertNotFound();
    $this->deleteJson(route('enterprise.offers.destroy', $offer))
        ->assertUnprocessable()->assertJsonValidationErrors('offer');
    $this->assertModelExists($offer);
    $this->post(route('enterprise.offers.store'), [
        ...$offerData, 'name' => 'Garden Room', 'photos' => [UploadedFile::fake()->image('garden.jpg', 100, 80)],
    ])->assertRedirect()->assertSessionHasNoErrors();
    $unused = EnterpriseOffer::query()->where('name', 'Garden Room')->sole();
    $unusedPhoto = $unused->photos()->sole();
    $this->delete(route('enterprise.offers.destroy', $unused))->assertRedirect()->assertSessionHasNoErrors();
    $this->assertModelMissing($unused);
    $this->assertModelMissing($unusedPhoto);
});

test('approved owners and display administrators can manage enterprise pages within the publication rules', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $office = enterpriseTestOffice();
    $owner = User::factory()->create();
    $editor = route('enterprise.page.edit');
    $update = route('enterprise.page.update');
    $this->actingAs($owner)->getJson($editor)->assertForbidden();
    $this->post(route('enterprise.store'), [...enterpriseTestPayload($office), ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    $this->getJson($editor)->assertForbidden();

    $decision = route('enterprise-reviews.decide', $application);
    catalogActAs($office)->post($decision, enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->post($decision, enterpriseTestDecision($application->refresh(), 'approve'))->assertRedirect();
    $organization = $application->refresh()->organization;
    $membership = $organization->memberships()->sole();
    $adminEditor = route('display-settings.enterprise-pages.edit', $organization);
    $adminUpdate = route('display-settings.enterprise-pages.update', $organization);
    $profile = route('tourism.enterprise-profile', $application);
    $this->getJson($adminEditor)->assertForbidden();
    catalogActAs($membership)->get($editor)->assertInertia(fn (Assert $page) => $page
        ->component('enterprise/page-settings')->where('version', 0)
        ->where('publicUrl', $profile)->where('hasPublishedListing', false));
    $this->getJson($adminEditor)->assertForbidden();

    $content = [
        'heading' => 'Stay by the Coast',
        'tagline' => 'Steps from the beach',
        'about' => 'Small cottages by the shore.',
        'footer' => 'Quiet hours begin at 10 pm.',
        'email' => 'reservations@example.invalid',
        'phone' => '+63 912 345 6789',
        'website' => 'https://example.invalid',
        'show_gallery' => true,
        'services' => [['name' => 'Airport pickup', 'price' => '500.00']],
    ];
    $this->patchJson($update, ['version' => 0, ...$content, 'website' => 'javascript:alert(1)'])
        ->assertUnprocessable()->assertJsonValidationErrors('website');
    $this->from($editor)->patch($update, ['version' => 0, ...$content])->assertRedirect($editor)->assertSessionHasNoErrors();
    $servicesManagement = route('enterprise.offers.index', ['section' => 'services']);
    $this->get($servicesManagement)->assertInertia(fn (Assert $page) => $page
        ->where('section', 'services')->where('services.0.name', 'Airport pickup')
        ->where('offers', null)->where('reservations', null));
    $this->post(route('enterprise.page.upload'), [
        'photo' => UploadedFile::fake()->image('shore.jpg', 100, 80), 'alt_text' => 'The shoreline',
    ])->assertRedirect($editor)->assertSessionHasNoErrors();
    $first = EnterprisePagePhoto::query()->sole();
    $this->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise'))->assertRedirect();
    $listing = CatalogListing::query()->sole();
    $public = route('tourism.business', $listing->slug);
    $firstPublicPhoto = route('tourism.business-photo', ['slug' => $listing->slug, 'photo' => $first->reference]);
    $this->get($public)->assertNotFound();
    $this->get($firstPublicPhoto)->assertNotFound();
    $this->get($profile)->assertInertia(fn (Assert $page) => $page
        ->where('enterprisePage', null)->has('enterprisePhotos', 0)->has('offers', 0));
    $explore = route('tourism.explore', ['lgu' => $application->lgu_id]);
    $accommodationCover = route('tourism.accommodation-cover', ['organization' => $organization->id, 'photo' => $first->reference]);
    $this->get($explore)->assertInertia(fn (Assert $page) => $page
        ->where('results.enterprises.data.0.cover.url', $accommodationCover));
    $this->get($accommodationCover)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    catalogPublish($listing, $membership, $office);

    $admin = platformMember();
    catalogActAs($admin)->get(route('display-settings.enterprise-pages.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enterprises.data.0.url', $adminEditor));
    $this->get($adminEditor)->assertInertia(fn (Assert $page) => $page
        ->where('publicUrl', $public)->where('hasPublishedListing', true)->where('photos.0.alt_text', 'The shoreline')
        ->where('content.services.0.price', '500.00'));
    $this->from($adminEditor)->patch($adminUpdate, ['version' => 1, ...$content, 'footer' => 'Call ahead for late arrivals.'])
        ->assertRedirect($adminEditor)->assertSessionHasNoErrors();
    $this->post(route('display-settings.enterprise-pages.upload', $organization), [
        'photo' => UploadedFile::fake()->image('cottage.png', 120, 80), 'alt_text' => 'A guest cottage',
    ])->assertRedirect($adminEditor)->assertSessionHasNoErrors();
    $cover = EnterprisePagePhoto::query()->whereKeyNot($first->id)->sole();
    $this->patch(route('display-settings.enterprise-pages.cover', [$organization, $cover->reference]))
        ->assertRedirect($adminEditor);
    $this->get(route('display-settings.enterprise-pages.photo', [$organization, $cover->reference]))
        ->assertOk()->assertHeader('Content-Type', 'image/jpeg');

    catalogActAs($membership)->patchJson($update, ['version' => 1, ...$content])
        ->assertUnprocessable()->assertJsonValidationErrors('version');
    $this->get($public)->assertInertia(fn (Assert $page) => $page
        ->where('enterprisePage.heading', 'Stay by the Coast')
        ->where('enterprisePage.footer', 'Call ahead for late arrivals.')
        ->where('enterprisePage.email', 'reservations@example.invalid')
        ->where('enterprisePage.services.0.name', 'Airport pickup')
        ->where('enterprisePhotos.0.alt_text', 'A guest cottage')->missing('enterprisePhotos.0.jpeg'));
    $this->get($explore)->assertInertia(fn (Assert $page) => $page
        ->where('results.enterprises.data.0.cover.alt_text', 'A guest cottage')
        ->where('results.enterprises.data.0.cover.url', route('tourism.business-photo', ['slug' => $listing->slug, 'photo' => $cover->reference])));
    $this->get($firstPublicPhoto)->assertOk()->assertHeader('Content-Type', 'image/jpeg')->assertHeader('Cache-Control', 'no-store, private');

    $this->from($editor)->patch($update, ['version' => 2, ...$content, 'show_gallery' => false, 'services' => []])
        ->assertRedirect($editor)->assertSessionHasNoErrors();
    $this->get($public)->assertInertia(fn (Assert $page) => $page->has('enterprisePhotos', 0)->has('enterprisePage.services', 0));
    $saveServices = route('enterprise.offers.save-services');
    $this->patch($saveServices, ['version' => 3, 'services' => [['name' => 'Laundry', 'price' => '150.00']]])
        ->assertRedirect($servicesManagement)->assertSessionHasNoErrors();
    $this->patchJson($saveServices, ['version' => 3, 'services' => []])->assertUnprocessable()->assertJsonValidationErrors('version');
    $this->get($public)->assertInertia(fn (Assert $page) => $page
        ->has('enterprisePhotos', 0)->where('enterprisePage.heading', 'Stay by the Coast')
        ->where('enterprisePage.services.0.name', 'Laundry'));
    $this->patch($saveServices, ['version' => 4, 'services' => []])
        ->assertRedirect($servicesManagement)->assertSessionHasNoErrors();
    $this->get($public)->assertInertia(fn (Assert $page) => $page->has('enterprisePage.services', 0));
    $this->get($explore)->assertInertia(fn (Assert $page) => $page->where('results.enterprises.data.0.cover', null));
    $this->get($firstPublicPhoto)->assertNotFound();
    $this->get($accommodationCover)->assertNotFound();
    $this->get(route('enterprise.page.photo', $first->reference))->assertOk();
    $this->delete(route('enterprise.page.remove-photo', $cover->reference))->assertRedirect($editor);
    $this->assertModelMissing($cover);

    catalogActAs($office)->post($decision, enterpriseTestDecision($application->refresh(), 'suspend'))->assertRedirect();
    catalogActAs($membership)->getJson($editor)->assertForbidden();
    $this->get($public)->assertNotFound();
    $this->get($firstPublicPhoto)->assertNotFound();
});

test('corrections, verification, approval and status changes control the enterprise workspace and public listing', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $owner = User::factory()->unverified()->create();
    $office = enterpriseTestOffice();
    $payload = enterpriseTestPayload($office);
    $this->actingAs($owner)->post(route('enterprise.store'), [
        ...$payload, ...enterpriseTestPermit(), 'permit_expires_on' => today()->subDay()->toDateString(),
    ])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    $decisionRoute = route('enterprise-reviews.decide', $application);
    $publicProfile = route('tourism.enterprise-profile', $application);
    $this->get($publicProfile)->assertNotFound();

    catalogActAs($office)->withSession(['tourism_portal' => 'lgu']);
    $this->postJson($decisionRoute, enterpriseTestDecision($application, 'approve'))->assertUnprocessable();
    $this->postJson($decisionRoute, enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))
        ->assertUnprocessable()->assertJsonValidationErrors('decision');
    $this->post($decisionRoute, enterpriseTestDecision($application, 'request_corrections'))->assertRedirect();
    $this->actingAs($owner)->post(route('enterprise.update', $application), [
        ...Arr::except($payload, ['lgu_id', 'province_id']), ...enterpriseTestPermit(), 'version' => $application->fresh()->version,
        'latitude' => '9.6005678', 'longitude' => '122.5005678',
    ])->assertRedirectToRoute('enterprise.show', $application);
    expect($application->fresh()->latitude)->toBe('9.6005678');

    catalogActAs($office);
    $this->post($decisionRoute, enterpriseTestDecision($application->refresh(), 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->postJson($decisionRoute, enterpriseTestDecision($application, 'approve'))->assertUnprocessable()->assertJsonValidationErrors('version');
    $this->post($decisionRoute, enterpriseTestDecision($application->refresh(), 'approve'))->assertRedirect();
    $application->refresh();
    $membership = $application->organization->memberships()->sole();
    expect($application->status)->toBe(Status::Approved)
        ->and($membership->user_id)->toBe($owner->id)
        ->and($membership->role->value)->toBe('enterprise_owner');

    $addressPage = route('tourism.explore', ['lgu' => $application->lgu_id]);
    $this->get($addressPage)->assertInertia(fn (Assert $page) => $page
        ->has('results.enterprises.data', 1)
        ->where('results.enterprises.data.0.title', $application->trade_name)
        ->where('results.enterprises.data.0.listing', null)
        ->where('results.enterprises.data.0.profile_url', $publicProfile)
        ->missing('results.enterprises.data.0.permit_number')
        ->missing('results.registeredEnterprises'));

    $this->get($publicProfile)->assertInertia(fn (Assert $page) => $page
        ->component('tourism/destination')
        ->where('destination.title', $application->trade_name)
        ->where('destination.address', $application->address)
        ->where('accommodationsUrl', $addressPage.'#accommodations')
        ->missing('destination.permit_number')->missing('destination.representative_phone'));

    $this->actingAs($owner)->post(route('enterprise.workspace', $application))->assertRedirectToRoute('verification.notice');
    $this->get(route('enterprise.show', $application))->assertOk();
    expect($owner->fresh()->hasVerifiedEmail())->toBeFalse();
    $owner->markEmailAsVerified();
    $this->post(route('enterprise.workspace', $application))->assertRedirectToRoute('dashboard');
    $this->get(route('dashboard'))->assertOk();
    $guest = User::factory()->unverified()->create();
    $profile = $guest->touristProfile()->create([
        'visit_code' => Str::uuid()->toString(), 'origin' => ['type' => 'foreign', 'country' => 'Japan'],
    ]);
    $checkIn = route('enterprise.guest-visits.store');
    $this->postJson($checkIn, ['code' => $profile->visit_code, 'party_size' => 0])
        ->assertUnprocessable()->assertJsonValidationErrors('party_size');
    $this->postJson($checkIn, ['code' => $profile->visit_code])
        ->assertUnprocessable()->assertJsonValidationErrors('code');
    $guest->markEmailAsVerified();
    $today = now('Asia/Manila')->toDateString();
    $tomorrow = now('Asia/Manila')->addDay()->toDateString();
    $trip = $profile->trips()->create([
        'companions' => [['name' => 'Sample Companion', 'birthdate' => '1995-02-03', 'contact_number' => '+63 991 234 5678']],
        'travel_start_date' => $today,
        'travel_end_date' => $today,
    ]);
    $profile->trips()->create([
        'companions' => [['name' => 'Future Companion']], 'travel_start_date' => $tomorrow, 'travel_end_date' => $tomorrow,
    ]);
    $checkInData = ['code' => $profile->visit_code, 'visit_type' => 'overnight'];
    $this->postJson($checkIn, [...$checkInData, 'visit_type' => 'weekly'])->assertUnprocessable()->assertJsonValidationErrors('visit_type');
    $this->postJson($checkIn, [...$checkInData, 'party_size' => 1])->assertUnprocessable()->assertJsonValidationErrors('party_size');
    $this->post($checkIn, $checkInData)->assertRedirectToRoute('enterprise.guest-visits.index');
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->component('dashboard')->where('enterpriseActivity.arrivals', 2)
        ->where('enterpriseActivity.checkedIn', 2)->where('enterpriseActivity.pendingReservations', 0));
    $visit = TouristVisit::query()->sole();
    expect($visit->tourist_trip_id)->toBe($trip->id)
        ->and($visit->companion_names)->toBe(['Sample Companion'])
        ->and($visit->getRawOriginal('companion_names'))->not->toContain('Sample Companion');
    $this->post($checkIn, $checkInData)->assertSessionHas('success', 'This guest already checked in today.');
    $this->assertDatabaseCount('tourist_visits', 1);
    $this->get(route('enterprise.guest-visits.index'))->assertInertia(fn (Assert $page) => $page
        ->component('enterprise/guest-visits')->where('arrivals.today', 2)->where('arrivals.total', 2)
        ->where('visits.data.0.guest', $guest->name)
        ->where('visits.data.0.origin.country', 'Japan')->where('visits.data.0.partySize', 2)
        ->where('visits.data.0.visitType', 'overnight')->where('visits.data.0.checkedOutAt', null)
        ->where('visits.data.0.companionNames', ['Sample Companion'])->missing('visits.data.0.email'));
    $checkout = route('enterprise.guest-visits.checkout', $visit);
    $this->patchJson(route('enterprise.guest-visits.checkout', $visit->id + 1))->assertNotFound();
    catalogActAs($office)->withSession(['tourism_portal' => 'lgu'])->patchJson($checkout)->assertForbidden();
    catalogActAs($membership)->withSession(['tourism_portal' => 'enterprise']);
    $this->travel(1)->days();
    $this->post($checkIn, $checkInData)->assertSessionHas('success', 'This guest is already checked in for an overnight stay.');
    $this->patch($checkout)->assertSessionHas('success', 'Guest checkout recorded.');
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->where('enterpriseActivity.arrivals', 0)->where('enterpriseActivity.checkedIn', 0));
    $checkedOutAt = $visit->refresh()->checked_out_at;
    expect($checkedOutAt->setTimezone('Asia/Manila')->toDateString())->toBe($tomorrow);
    $this->patch($checkout)->assertSessionHas('success', 'This guest has already checked out.');
    expect($visit->fresh()->checked_out_at->equalTo($checkedOutAt))->toBeTrue();
    $this->post($checkIn, [...$checkInData, 'visit_type' => 'day_tour', 'party_size' => 5])->assertRedirect();
    $this->get(route('enterprise.guest-visits.index'))->assertInertia(fn (Assert $page) => $page
        ->where('arrivals.today', 5)->where('arrivals.total', 7)
        ->has('visits.data', 2)->where('visits.data.0.visitType', 'day_tour')->where('visits.data.0.partySize', 5)
        ->where('visits.data.0.companionNames', ['Future Companion'])
        ->where('visits.data.1.checkedOutAt', $checkedOutAt->setTimezone('Asia/Manila')->format('M j, Y g:i A')));
    $this->travelBack();
    $this->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise', ['title' => $application->trade_name, 'room_count' => '15', 'guest_capacity' => '30']))->assertRedirect();
    $listing = CatalogListing::query()->sole();
    $publicRoute = route('public.enterprises.show', $listing->slug);
    $this->getJson($publicRoute)->assertNotFound();
    $this->post(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    catalogActAs($office)->withSession(['tourism_portal' => 'lgu'])->get(route('moderation.show', $listing))->assertOk();
    $this->post(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'verification_confirmed' => true,
        'reason' => 'Synthetic publication checked.'])->assertRedirect();
    $this->getJson($publicRoute)->assertOk()->assertJsonPath('data.room_count', 15)->assertJsonMissingPath('data.registration_reference');
    $business = route('tourism.business', $listing->slug);
    $this->get($publicProfile)->assertRedirect($business);
    $this->get($business)->assertInertia(fn (Assert $page) => $page
        ->where('destination.room_count', 15)->where('destination.guest_capacity', 30)
        ->where('accommodationsUrl', $addressPage.'#accommodations'));
    $this->get($addressPage)->assertInertia(fn (Assert $page) => $page
        ->has('results.enterprises.data', 1)->where('results.enterprises.data.0.listing.id', $listing->id)
        ->where('results.enterprises.data.0.profile_url', $business));
    $budgetPreferences = ['activities' => [], 'categories' => [], 'budget' => '25.50'];
    $this->actingAs($guest)->patch(route('tourist.preferences'), $budgetPreferences)->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page->has('enterpriseRecommendations', 1)
        ->where('enterpriseRecommendations.0.title', $application->trade_name)->where('enterpriseRecommendations.0.rate.amount', 25.5));
    $this->patch(route('tourist.preferences'), [...$budgetPreferences, 'budget' => '25.49'])->assertRedirect();
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page->has('enterpriseRecommendations', 0));

    catalogActAs($office)->withSession(['tourism_portal' => 'lgu']);
    $this->post($decisionRoute, enterpriseTestDecision($application->refresh(), 'suspend'))->assertRedirect();
    $this->getJson($publicRoute)->assertNotFound();
    $this->get($addressPage)->assertInertia(fn (Assert $page) => $page
        ->has('results.enterprises.data', 0));
    $this->get($publicProfile)->assertNotFound();
    $this->actingAs($owner)->withSession(['tourism_portal' => 'enterprise', 'active_membership_id' => $membership->id])
        ->getJson(route('catalog.index', 'enterprise'))->assertForbidden();
    $this->postJson($checkIn, ['code' => $profile->visit_code])->assertForbidden();
    $this->get(route('enterprise.show', $application))->assertOk();
    catalogActAs($office)->withSession(['tourism_portal' => 'lgu']);
    $this->post($decisionRoute, enterpriseTestDecision($application->refresh(), 'reinstate'))->assertRedirect();
    $this->getJson($publicRoute)->assertOk();
    $this->post($decisionRoute, enterpriseTestDecision($application->refresh(), 'cancel'))->assertRedirect();
    $this->getJson($publicRoute)->assertNotFound();
    $this->assertDatabaseHas('audit_logs', ['action' => 'enterprise_application.cancel', 'actor_id' => $office->user_id]);
    expect($application->fresh()->status)->toBe(Status::Cancelled);
});

test('an approved registration can explicitly link a matching office listing without transferring ownership', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $office = enterpriseTestOffice();
    $staff = tenantMember('lgu_staff', $office->organization);
    $payload = enterpriseTestPayload($office);
    catalogActAs($staff)->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise', ['title' => $payload['trade_name']]))->assertRedirect();
    $listing = CatalogListing::query()->sole();
    catalogPublish($listing, $staff, $office);
    $publicRoute = route('public.enterprises.show', $listing->slug);
    $this->getJson($publicRoute)->assertOk();

    $this->actingAs(User::factory()->create())->post(route('enterprise.store'), [...$payload, ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    $decisionRoute = route('enterprise-reviews.decide', $application);
    catalogActAs($office)->post($decisionRoute, enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->postJson($decisionRoute, enterpriseTestDecision($application->refresh(), 'approve'))->assertUnprocessable()
        ->assertJsonValidationErrors('directory_listing_id');
    $this->post($decisionRoute, enterpriseTestDecision($application, 'approve', ['directory_listing_id' => $listing->id]))->assertRedirect();
    expect($application->fresh()->directory_listing_id)->toBe($listing->id)
        ->and($listing->fresh()->organization_id)->toBe($office->organization_id);
    $owner = $application->fresh()->organization->memberships()->sole();
    $business = route('tourism.business', $listing->slug);
    catalogActAs($owner)->get(route('enterprise.page.edit'))->assertInertia(fn (Assert $page) => $page->where('publicUrl', $business));
    $this->patch(route('enterprise.page.update'), [
        'version' => 0, 'tagline' => 'Seaside stays in Hinoba-an', 'show_gallery' => true, 'services' => [],
    ])->assertRedirect()->assertSessionHasNoErrors();
    $this->get($business)->assertInertia(fn (Assert $page) => $page->where('enterprisePage.tagline', 'Seaside stays in Hinoba-an'));
    catalogActAs($office);
    $this->post($decisionRoute, enterpriseTestDecision($application->refresh(), 'suspend'))->assertRedirect();
    $this->getJson($publicRoute)->assertNotFound();
});

test('reservation changes broadcast to private channels that only the business owner and the guest can join', function () {
    Storage::fake(EnterpriseApplications::DISK);
    Event::fake([ReservationUpdated::class]);
    $owner = User::factory()->create();
    $office = enterpriseTestOffice();
    $this->actingAs($owner)->post(route('enterprise.store'), [...enterpriseTestPayload($office), ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    catalogActAs($office);
    $this->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application->refresh(), 'approve'))->assertRedirect();
    $this->actingAs($owner)->post(route('enterprise.workspace', $application))->assertRedirect();
    $this->post(route('enterprise.offers.store'), ['name' => 'Deluxe Room', 'kind' => 'nightly', 'price' => '1200.00', 'capacity' => 2, 'units' => 1, 'is_active' => true])
        ->assertRedirect()->assertSessionHasNoErrors();
    $organizationId = EnterpriseOffer::query()->sole()->organization_id;
    $ownerMembership = $application->fresh()->organization->memberships()->sole();
    $this->withSession(['tourism_portal' => null]);
    $guest = User::factory()->create();
    $profile = $guest->touristProfile()->create();
    $start = today('Asia/Manila')->addDays(2);

    $this->actingAs($guest)->post(route('tourism.profile-reserve', $application), [
        'offer_id' => EnterpriseOffer::query()->sole()->id, 'starts_on' => $start->toDateString(),
        'ends_on' => $start->copy()->addDay()->toDateString(), 'units' => 1, 'guests' => 2,
    ])->assertRedirectToRoute('tourist.reservations.index');
    $reservation = EnterpriseReservation::query()->sole();
    Event::assertDispatched(ReservationUpdated::class, fn (ReservationUpdated $event) => $event->organizationId === $organizationId
        && $event->touristProfileId === $profile->id && $event->reference === $reservation->reference && $event->status === 'pending');

    catalogActAs($ownerMembership)->patch(route('enterprise.offers.decide', $reservation), ['status' => 'confirmed'])->assertRedirect();
    Event::assertDispatched(ReservationUpdated::class, fn (ReservationUpdated $event) => $event->status === 'confirmed');
    Event::assertDispatchedTimes(ReservationUpdated::class, 2);

    $event = new ReservationUpdated($organizationId, $profile->id, $reservation->reference, 'confirmed');
    expect(array_map(fn ($channel) => $channel->name, $event->broadcastOn()))
        ->toBe(["private-enterprises.{$organizationId}.reservations", "private-tourists.{$profile->id}.reservations"])
        ->and($event->broadcastWith())->toBe(['reference' => $reservation->reference, 'status' => 'confirmed']);

    $enterprise = new EnterpriseReservationsChannel;
    $tourist = new TouristReservationsChannel;
    expect($enterprise->join($owner, (string) $organizationId))->toBeTrue()
        ->and($enterprise->join($guest, (string) $organizationId))->toBeFalse()
        ->and($enterprise->join($office->user, (string) $organizationId))->toBeFalse()
        ->and($enterprise->join($owner, 'not-a-number'))->toBeFalse()
        ->and($tourist->join($guest, (string) $profile->id))->toBeTrue()
        ->and($tourist->join($owner, (string) $profile->id))->toBeFalse();

    $live = fn ($response, string $prop) => $response->viewData('page')['liveProps'][$prop]['listeners'][0];
    $offers = catalogActAs($ownerMembership)->get(route('enterprise.offers.index', ['section' => 'reservations']))->assertOk();
    expect($live($offers, 'reservations'))->toBe(['channel' => ['name' => "enterprises.{$organizationId}.reservations", 'type' => 'private'], 'events' => ['reservation.updated']])
        ->and($live($offers, 'pendingReservations')['channel']['name'])->toBe("enterprises.{$organizationId}.reservations");
    $this->withSession(['tourism_portal' => null]);
    $mine = $this->actingAs($guest)->get(route('tourist.reservations.index'))->assertOk();
    expect($live($mine, 'reservations')['channel'])->toBe(['name' => "tourists.{$profile->id}.reservations", 'type' => 'private']);
});

test('enterprise arrival summaries group guest counts by Philippine date and export only the active workspace', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $mobileSummary = route('mobile.enterprise.arrival-summary.index');
    $mobileExport = route('mobile.enterprise.arrival-summary.export');
    $webSummary = route('enterprise.arrival-summary.index');
    $webExport = route('enterprise.arrival-summary.export');
    $this->getJson($mobileExport)->assertUnauthorized();

    $owner = User::factory()->create();
    $office = enterpriseTestOffice();
    $this->actingAs($owner)->post(route('enterprise.store'), [...enterpriseTestPayload($office), ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    catalogActAs($office)->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application->refresh(), 'approve'))->assertRedirect();
    $enterprise = $application->refresh()->organization;
    $outside = Organization::factory()->create(['type' => 'enterprise']);
    $staff = tenantMember('enterprise_staff', $enterprise);
    $this->getJson($webSummary)->assertForbidden();
    $this->getJson($webExport)->assertForbidden();
    $this->withToken(MobileEnterpriseSession::issueFor($staff->user))->getJson($mobileSummary)->assertOk()
        ->assertJsonPath('arrivals.data', []);

    $guest = User::factory()->create()->touristProfile()->create();
    $companionGroup = User::factory()->create()->touristProfile()->create();
    $calendar = now('Asia/Manila')->setDate(2026, 1, 1)->startOfDay();
    $expectedCsv = "Year-Month-Day,\"Number of Tourist Arrivals\"\r\n";
    foreach (range(26, 1) as $day) {
        $date = $calendar->copy()->day($day);
        $visit = [
            'tourist_profile_id' => $guest->id, 'organization_id' => $enterprise->id,
            'origin' => ['type' => 'foreign', 'country' => 'Japan'],
            'visit_date' => $date->toDateString(), 'visited_at' => $date->copy()->utc(), 'party_size' => 2,
        ];
        TouristVisit::query()->create($visit);
        if ($day === 26) {
            TouristVisit::query()->create([...$visit, 'tourist_profile_id' => $companionGroup->id, 'party_size' => 3]);
            TouristVisit::query()->create([...$visit, 'organization_id' => $outside->id, 'party_size' => 100]);
        }
        $expectedCsv .= $date->toDateString().','.($day === 26 ? 5 : 2)."\r\n";
    }

    $this->getJson($mobileSummary)->assertOk()->assertJsonCount(25, 'arrivals.data')
        ->assertJsonPath('arrivals.data.0', ['date' => '2026-01-26', 'total' => 5]);
    $this->getJson($mobileSummary.'?page=2')->assertOk()->assertJsonPath('arrivals.data', [['date' => '2026-01-01', 'total' => 2]]);
    $this->withHeader('X-Enterprise-Workspace', (string) $outside->id)->getJson($mobileExport)->assertForbidden();
    $this->flushHeaders()->withToken(MobileEnterpriseSession::issueFor($staff->user));
    $download = $this->get($mobileExport.'?page=2')->assertOk()->assertDownload('tourist-arrival-summary.csv');
    expect($download->streamedContent())->toBe($expectedCsv);

    catalogActAs($staff)->flushHeaders()->withSession(['tourism_portal' => 'enterprise']);
    $this->get($webSummary)->assertInertia(fn (Assert $page) => $page->component('enterprise/arrival-summary')
        ->where('arrivals.data.0', ['date' => '2026-01-26', 'total' => 5]));
    expect($this->get($webExport)->assertDownload('tourist-arrival-summary.csv')->streamedContent())->toBe($expectedCsv);
});

test('the enterprise mobile workspace uses website reservations, guest visits, page settings, and tenant permissions', function () {
    Storage::fake(EnterpriseApplications::DISK);
    $owner = User::factory()->create();
    $office = enterpriseTestOffice();
    $this->actingAs($owner)->post(route('enterprise.store'), [...enterpriseTestPayload($office), ...enterpriseTestPermit()])->assertRedirect();
    $application = EnterpriseApplication::query()->sole();
    catalogActAs($office)->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application, 'verify', enterpriseTestChecks()))->assertRedirect();
    $this->post(route('enterprise-reviews.decide', $application), enterpriseTestDecision($application->refresh(), 'approve'))->assertRedirect();
    $organization = $application->refresh()->organization;
    $staff = tenantMember('enterprise_staff', $organization)->user;
    $offerData = ['name' => 'Native room', 'kind' => 'nightly', 'price' => '1200.50', 'capacity' => 2, 'units' => 1, 'is_active' => true];
    $outside = Organization::factory()->create(['type' => 'enterprise']);
    $outsideOffer = EnterpriseOffer::query()->create([...$offerData, 'organization_id' => $outside->id]);
    $base = '/api/mobile/enterprise';
    $this->getJson($base.'/workspace')->assertUnauthorized();
    $ownerToken = $this->postJson($base.'/login', ['email' => $owner->email, 'password' => 'password'])->assertOk()->json('token');
    $this->withToken($ownerToken)->getJson($base.'/workspace')->assertOk()
        ->assertJsonPath('organization.id', $organization->id)->assertJsonPath('canManage', true)
        ->assertJsonPath('canManageMembers', false);
    $this->getJson($base.'/members')->assertForbidden();
    $this->withHeader('X-Enterprise-Workspace', (string) $outside->id)->getJson($base.'/workspace')->assertForbidden();
    $this->flushHeaders()->withToken($ownerToken);
    $this->patchJson($base.'/offers/'.$outsideOffer->id, $offerData)->assertNotFound();
    $this->post($base.'/offers', [...$offerData, 'photos' => [UploadedFile::fake()->image('native-room.jpg')]], ['Accept' => 'application/json'])
        ->assertNoContent();
    $offer = EnterpriseOffer::query()->where('organization_id', $organization->id)->sole();
    $offerPhoto = $offer->photos()->sole();
    $this->getJson($base.'/offers')->assertOk()->assertJsonPath('offers.data.0.name', $offer->name)
        ->assertJsonPath('offers.data.0.photos.0.url', $base.'/offers/photos/'.$offerPhoto->id);
    $this->get($base.'/offers/photos/'.$offerPhoto->id)->assertOk()->assertHeader('Content-Type', 'image/jpeg');

    $guest = User::factory()->create();
    $guestProfile = $guest->touristProfile()->create([
        'visit_code' => (string) Str::uuid(),
        'origin' => ['type' => 'foreign', 'country' => 'Japan'],
    ]);
    $dates = ['starts_on' => today('Asia/Manila')->addDay()->toDateString(), 'ends_on' => today('Asia/Manila')->addDays(2)->toDateString()];
    $this->actingAs($guest)->post(route('tourism.profile-reserve', $application), [
        'offer_id' => $offer->id, ...$dates, 'units' => 1, 'guests' => 2,
    ])->assertRedirectToRoute('tourist.reservations.index');
    $reservation = $offer->reservations()->sole();
    $this->getJson($base.'/offers')->assertOk()->assertJsonPath('reservations.data.0.reference', $reservation->reference)
        ->assertJsonPath('pendingReservations', 1);
    $this->patchJson($base.'/offers/reservations/'.$reservation->reference, ['status' => 'confirmed'])->assertNoContent();
    expect($reservation->refresh()->status)->toBe('confirmed');

    $page = ['version' => 0, 'heading' => 'Native page', 'show_gallery' => true, 'services' => [['name' => 'Pickup']]];
    $this->patchJson($base.'/page-settings', $page)->assertNoContent();
    $this->patchJson($base.'/offers/services', ['version' => 0, 'services' => []])->assertUnprocessable()->assertJsonValidationErrors('version');
    $this->patchJson($base.'/offers/services', ['version' => 1, 'services' => [['name' => 'Laundry']]])->assertNoContent();
    $this->post($base.'/page-settings/photos', [
        'photo' => UploadedFile::fake()->image('guest-room.jpg'), 'alt_text' => 'The guest room',
    ], ['Accept' => 'application/json'])->assertNoContent();
    $photo = EnterprisePagePhoto::query()->sole();
    $this->patchJson($base.'/page-settings/photos/'.$photo->reference.'/cover')->assertNoContent();
    $this->getJson($base.'/page-settings')->assertOk()->assertJsonPath('content.heading', 'Native page')
        ->assertJsonPath('content.services.0.name', 'Laundry')->assertJsonPath('photos.0.reference', $photo->reference);
    $this->get($base.'/page-settings/photos/'.$photo->reference)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->deleteJson($base.'/page-settings/photos/'.$photo->reference)->assertNoContent();

    $staffToken = $this->postJson($base.'/login', ['email' => $staff->email, 'password' => 'password'])->assertOk()->json('token');
    $this->withToken($staffToken)->getJson($base.'/workspace')->assertOk()->assertJsonPath('canManage', false)->assertJsonPath('canRecordGuestVisits', true);
    $this->getJson($base.'/offers')->assertForbidden();
    $this->getJson($base.'/page-settings')->assertForbidden();
    $visitRequest = ['code' => $guestProfile->visit_code, 'party_size' => 2, 'visit_type' => 'overnight'];
    $this->postJson($base.'/guest-visits', $visitRequest)->assertOk()->assertJsonPath('message', 'Guest check-in recorded.');
    $this->postJson($base.'/guest-visits', $visitRequest)->assertOk()->assertJsonPath('message', 'This guest already checked in today.');
    $visit = TouristVisit::query()->sole();
    $this->getJson($base.'/guest-visits')->assertOk()->assertJsonPath('visits.data.0.id', $visit->id)->assertJsonPath('arrivals.today', 2);
    $this->getJson($base.'/workspace')->assertOk()->assertJsonPath('checkedIn', 2);
    $this->patchJson($base.'/guest-visits/'.$visit->id.'/checkout')->assertOk()->assertJsonPath('message', 'Guest checkout recorded.');
    $this->getJson($base.'/workspace')->assertOk()->assertJsonPath('checkedIn', 0)->assertJsonPath('arrivals.total', 2);

    Storage::fake('catalog');
    $catalog = $base.'/catalog';
    $listingData = catalogPayload('enterprise');
    $this->getJson($catalog.'/options')->assertOk()->assertJsonPath('canPublish', false);
    $listingId = $this->postJson($catalog, $listingData)->assertCreated()->json('id');
    $listing = CatalogListing::query()->findOrFail($listingId);
    $detail = $catalog.'/'.$listing->id;
    expect($listing->organization_id)->toBe($organization->id);
    $this->getJson($catalog)->assertOk()->assertJsonPath('listings.data.0.id', $listing->id)
        ->assertJsonPath('enterpriseCatalog.offers.data.0.id', $offer->id);
    $this->getJson($detail)->assertOk()->assertJsonPath('permissions.edit', true)->assertJsonPath('permissions.delete', false);
    $this->deleteJson($detail, [...catalogToken($listing), 'reason' => 'Staff may not remove a listing.'])->assertForbidden();
    $this->patchJson($detail, [...$listingData, ...catalogToken($listing), 'title' => 'Updated mobile listing'])->assertNoContent();
    $this->post($detail.'/media', [
        ...catalogToken($listing), 'photo' => UploadedFile::fake()->image('listing.jpg', 160, 160),
        'alt_text' => 'A view of the listing', 'credit' => 'Enterprise owner', 'license' => 'owned', 'rights_confirmed' => true,
    ], ['Accept' => 'application/json'])->assertNoContent();
    $mediaId = $listing->media()->sole()->id;
    $photoUrl = $catalog.'/media/'.$mediaId;
    $this->getJson($detail)->assertOk()->assertJsonPath('revision.title', 'Updated mobile listing')
        ->assertJsonPath('media.0.url', $photoUrl)->assertJsonMissingPath('media.0.path');
    $this->flushHeaders()->getJson($photoUrl)->assertUnauthorized();
    $this->withToken($staffToken)->get($photoUrl)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->deleteJson($detail.'/media/'.$mediaId, catalogToken($listing))->assertNoContent();
    $this->postJson($detail.'/submit', [...catalogToken($listing), 'publication_consent' => true, 'publish_now' => true])->assertForbidden();
    $this->postJson($detail.'/submit', [...catalogToken($listing), 'publication_consent' => true])->assertNoContent();
    $this->getJson($detail)->assertOk()->assertJsonPath('revision.status', 'submitted')->assertJsonPath('permissions.edit', false);
    catalogActAs($office)->flushHeaders()->postJson(route('catalog.review', $listing), [
        ...catalogToken($listing), 'decision' => 'approve', 'verification_confirmed' => true, 'reason' => 'Synthetic evidence was verified.',
    ])->assertRedirect();
    $withdraw = ['published_revision_id' => $listing->refresh()->published_revision_id, 'reason' => 'The property is no longer available.'];
    $this->withToken($staffToken)->postJson($detail.'/withdraw', $withdraw)->assertForbidden();
    $this->withToken($ownerToken)->postJson($detail.'/withdraw', $withdraw)->assertNoContent();
    $this->deleteJson($detail, [...catalogToken($listing), 'reason' => 'This test property is no longer listed.'])->assertNoContent();
    $this->getJson($detail)->assertNotFound();
});
