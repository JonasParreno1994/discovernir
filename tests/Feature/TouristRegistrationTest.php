<?php

use App\Models\CatalogListing;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\Province;
use App\Models\Region;
use App\Models\TouristProfile;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function touristRegistrationPayload(): array
{
    return [
        'name' => 'Sample Tourist',
        'email' => 'Tourist@example.invalid',
        'birthdate' => '1990-01-01',
        'contact_number' => '09175550102',
        'password' => 'TouristSamplePassword27!',
        'password_confirmation' => 'TouristSamplePassword27!',
        'origin' => ['type' => 'domestic', 'province' => 'Negros Occidental', 'municipality' => 'Bacolod City'],
        'documents' => [
            [
                'type' => 'passport',
                'file' => UploadedFile::fake()->createWithContent('passport.pdf', '%PDF-1.7 test passport'),
            ],
            [
                'type' => 'national_id',
                'file' => UploadedFile::fake()->createWithContent('id.pdf', '%PDF-1.7 test ID'),
            ],
        ],
    ];
}

test('tourists can open their account immediately and verify their email to unlock the QR code', function () {
    Notification::fake();

    $this->get(route('tourist.register'))
        ->assertInertia(fn (Assert $page) => $page->component('tourist/register')->has('documentTypes')->has('passwordRules'));
    $this->post(route('tourist.register.store'), [...touristRegistrationPayload(), 'age' => 1])
        ->assertRedirectToRoute('verification.notice');

    $user = User::query()->where('email', 'tourist@example.invalid')->sole();
    $this->assertAuthenticatedAs($user);
    $this->assertDatabaseHas('tourist_profiles', ['user_id' => $user->id]);
    $this->assertDatabaseMissing('organization_memberships', ['user_id' => $user->id]);
    expect($user->hasVerifiedEmail())->toBeFalse();
    $profile = $user->touristProfile()->firstOrFail();
    expect($profile->registration_details)->toBe([
        'birthdate' => '1990-01-01',
        'contact_number' => '09175550102',
        'age_at_registration' => now('Asia/Manila')->year - 1990,
    ]);
    expect($profile->toArray())->not->toHaveKey('registration_details');
    expect($profile->origin)->toBe(touristRegistrationPayload()['origin']);
    expect(Str::isUuid($profile->visit_code))->toBeTrue();

    $this->get(route('verification.notice'))->assertInertia(fn (Assert $page) => $page
        ->component('auth/verify-email')->where('portal', 'tourist'));
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->component('tourist/account')->where('visitCode', null)->where('visitQr', null)->where('companionNames', []));
    $this->postJson(route('tourism.reserve', 'sample-resort'))->assertForbidden();
    $this->get(route('tourist.qr-download'))->assertRedirectToRoute('verification.notice');

    $this->post(route('logout'))->assertRedirect();
    $this->post(route('tourist.login.store'), ['email' => $user->email, 'password' => 'TouristSamplePassword27!'])
        ->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertOk();

    Notification::assertSentTo($user, VerifyEmail::class, function (VerifyEmail $notification) use ($user) {
        $this->getJson($notification->toMail($user)->actionUrl)->assertNoContent();

        return true;
    });
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
    $this->actingAs($user->fresh());
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->component('tourist/account')->where('visitCode', $profile->visit_code)
        ->where('visitQr', fn ($qr) => str_starts_with($qr, 'data:image/svg+xml;base64,')));
    $download = $this->get(route('tourist.qr-download'))->assertOk()
        ->assertHeader('Content-Type', 'image/png')->assertDownload('discover-nir-tourist-qr.png');
    expect(str_starts_with($download->getContent(), "\x89PNG\r\n\x1a\n"))->toBeTrue();
    expect(array_slice(getimagesizefromstring($download->getContent()), 0, 2))->toBe([640, 704]);
    $this->get(route('dashboard'))->assertRedirectToRoute('tourist.index');
    $this->getJson(route('workspace.index'))->assertForbidden();

    $this->post(route('logout'))->assertRedirect();
    $this->get(route('tourist.index'))->assertRedirectToRoute('tourist.login');
    $this->get(route('tourist.login'))->assertInertia(fn (Assert $page) => $page->component('tourist/login'));
    $this->post(route('tourist.login.store'), ['email' => $user->email, 'password' => 'TouristSamplePassword27!'])
        ->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertOk();
});

test('one tourist can register companions without creating accounts for them', function () {
    $this->postJson(route('tourist.register.store'), [...touristRegistrationPayload(), 'birthdate' => null, 'contact_number' => '123'])
        ->assertUnprocessable()->assertJsonValidationErrors(['birthdate', 'contact_number']);
    $companion = ['name' => 'Sample Companion', 'birthdate' => '2000-05-20', 'contact_number' => '+63 917 555 0101'];
    $invalid = [...$companion, 'birthdate' => now('Asia/Manila')->addDay()->toDateString(), 'contact_number' => '123'];
    $this->postJson(route('tourist.register.store'), [...touristRegistrationPayload(), 'companions' => [$invalid]])
        ->assertUnprocessable()->assertJsonValidationErrors(['companions.0.birthdate', 'companions.0.contact_number']);

    $this->post(route('tourist.register.store'), [...touristRegistrationPayload(), 'companions' => [$companion]])
        ->assertRedirectToRoute('verification.notice');

    $profile = TouristProfile::query()->sole();
    expect($profile->companions)->toBe([$companion])
        ->and($profile->getRawOriginal('companions'))->not->toContain($companion['contact_number']);
    $this->assertDatabaseMissing('users', ['name' => $companion['name']]);
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->where('companionNames', [$companion['name']])->missing('companions'));

    $returningCompanion = [...$companion, 'name' => 'Returning Trip Companion'];
    $today = now('Asia/Manila')->toDateString();
    $dates = ['travel_start_date' => $today, 'travel_end_date' => $today];
    $this->postJson(route('tourist.trips.store'))->assertUnprocessable()
        ->assertJsonValidationErrors(['travel_start_date', 'travel_end_date']);
    $this->postJson(route('tourist.trips.store'), [...$dates, 'travel_end_date' => '1900-01-01'])
        ->assertUnprocessable()->assertJsonValidationErrors('travel_end_date');
    $this->postJson(route('tourist.trips.store'), [...$dates, 'companions' => [$invalid]])
        ->assertUnprocessable()->assertJsonValidationErrors('companions.0.birthdate');
    $this->post(route('tourist.trips.store'), [...$dates, 'companions' => [$returningCompanion]])
        ->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->where('companionNames', [$returningCompanion['name']])
        ->where('registrationTrip.companionNames', [$companion['name']])
        ->where('trips.0.travelStartDate', $today)->where('trips.0.travelEndDate', $today)
        ->where('trips.0.companionNames', [$returningCompanion['name']])->missing('trips.0.companions'));
    $tomorrow = now('Asia/Manila')->addDay()->toDateString();
    $this->post(route('tourist.trips.store'), ['travel_start_date' => $tomorrow, 'travel_end_date' => $tomorrow])
        ->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->where('companionNames', [$returningCompanion['name']]));
    $this->post(route('tourist.trips.store'), $dates)->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->where('companionNames', [])->has('trips', 3)
        ->where('trips.2.companionNames', [$returningCompanion['name']]));
    expect($profile->fresh()->visit_code)->toBe($profile->visit_code);
});

test('tourists can save a foreign country and existing verified accounts get a code when they add their origin', function () {
    $user = User::factory()->create();
    $profile = $user->touristProfile()->create();
    $this->actingAs($user)->get(route('tourist.index'))
        ->assertInertia(fn (Assert $page) => $page->where('visitCode', null));
    $this->get(route('tourist.qr-download'))->assertNotFound();
    $this->patchJson(route('tourist.origin'), ['origin' => ['type' => 'domestic', 'province' => 'Batangas']])
        ->assertUnprocessable()->assertJsonValidationErrors('origin.municipality');
    $this->patch(route('tourist.origin'), ['origin' => ['type' => 'foreign', 'country' => 'Japan', 'province' => 'Discarded']])
        ->assertRedirectToRoute('tourist.index');
    $profile->refresh();
    expect($profile->origin)->toBe(['type' => 'foreign', 'country' => 'Japan']);
    $code = $profile->visit_code;
    expect(Str::isUuid($code))->toBeTrue();
    $this->patch(route('tourist.origin'), ['origin' => ['type' => 'foreign', 'country' => 'Australia']])->assertRedirect();
    expect($profile->fresh()->visit_code)->toBe($code);
});

test('saved preferences recommend published NIR attractions using activity and category matches', function () {
    $region = Region::query()->where('psgc_code', '1800000000')->first() ?? Region::factory()->create(['psgc_code' => '1800000000']);
    $province = Province::factory()->for($region)->create();
    $lgu = Lgu::factory()->for($province)->create();
    $organization = Organization::factory()->for($lgu)->create();
    $editor = tenantMember('lgu_staff', $organization);
    $reviewer = tenantMember('lgu_admin', $organization);
    $payload = catalogPayload('attraction', ['title' => 'Synthetic Beach', 'activities' => ['swimming', 'photography']]);
    catalogActAs($editor)->post(route('catalog.store', 'attraction'), $payload)->assertRedirect();
    $listing = CatalogListing::query()->sole();
    catalogPublish($listing, $editor, $reviewer);
    catalogActAs($editor)->post(route('catalog.store', 'attraction'), [...$payload, 'title' => 'Unpublished Beach'])->assertRedirect();

    $tourist = User::factory()->unverified()->create();
    $tourist->touristProfile()->create();
    $data = ['activities' => ['swimming'], 'categories' => [$payload['category_id']], 'province_id' => $province->id, 'lgu_id' => $lgu->id, 'stay_nights' => '0'];
    $this->actingAs($tourist)->patch(route('tourist.preferences'), $data)->assertRedirectToRoute('tourist.index');
    $this->get(route('tourist.index'))->assertInertia(fn (Assert $page) => $page
        ->where('preferences.stay_nights', 0)
        ->has('recommendations', 1)->where('recommendations.0.title', 'Synthetic Beach')
        ->where('recommendations.0.score', 2)->where('recommendations.0.activities', ['Swimming']));
    $this->patchJson(route('tourist.preferences'), [...$data, 'lgu_id' => Lgu::factory()->create()->id])
        ->assertUnprocessable()->assertJsonValidationErrors('lgu_id');
    $this->patchJson(route('tourist.preferences'), [...$data, 'stay_nights' => -1])
        ->assertUnprocessable()->assertJsonValidationErrors('stay_nights');
});

test('tourist signup rejects missing, duplicate and invalid files without creating an account', function () {
    Notification::fake();
    $payload = touristRegistrationPayload();
    $this->postJson(route('tourist.register.store'), [...$payload, 'documents' => [$payload['documents'][0]]])
        ->assertUnprocessable()->assertJsonValidationErrors('documents');

    $payload['documents'][1]['file'] = $payload['documents'][0]['file'];
    $this->postJson(route('tourist.register.store'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('documents.1.file');

    $payload['documents'][1]['file'] = UploadedFile::fake()->create('photo.png', 3073);
    $this->postJson(route('tourist.register.store'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('documents.1.file');

    $payload['documents'][1] = ['type' => 'unknown', 'file' => UploadedFile::fake()->create('file.txt')];
    $this->postJson(route('tourist.register.store'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors(['documents.1.type', 'documents.1.file']);

    $this->assertDatabaseMissing('users', ['email' => 'tourist@example.invalid']);
    expect(TouristProfile::query()->exists())->toBeFalse();
    Notification::assertNothingSent();
});

test('existing accounts cannot be claimed or used to sign in as a tourist', function () {
    $user = User::factory()->create(['email' => 'tourist@example.invalid']);

    $this->postJson(route('tourist.register.store'), touristRegistrationPayload())
        ->assertUnprocessable()->assertJsonValidationErrors('email');
    $this->postJson(route('tourist.login.store'), ['email' => $user->email, 'password' => 'password'])
        ->assertUnprocessable()->assertJsonValidationErrors('email');
    $this->assertGuest();
    $this->actingAs($user)->getJson(route('tourist.index'))->assertForbidden();
    expect($user->touristProfile()->exists())->toBeFalse();
});
