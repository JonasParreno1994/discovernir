<?php

use App\Enums\AccountStatus;
use App\Models\MobileTouristSession;
use App\Models\User;
use App\Notifications\VerifyMobileTouristEmail;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Laravel\Fortify\Fortify;

test('mobile tourists can register, sign out, sign in and use their verified account', function () {
    Notification::fake();
    $password = 'MobileTouristSample27!';
    $signup = [
        'name' => 'Mobile Tourist',
        'email' => 'Mobile@example.test',
        'birthdate' => '1990-01-01',
        'contact_number' => '09175550102',
        'password' => $password,
        'password_confirmation' => $password,
        'origin' => ['type' => 'domestic', 'province' => 'Negros Occidental', 'municipality' => 'Bacolod City'],
        'documents' => [
            ['type' => 'passport', 'file' => UploadedFile::fake()->createWithContent('passport.pdf', '%PDF-1.7 sample passport')],
            ['type' => 'national_id', 'file' => UploadedFile::fake()->image('id.jpg')],
        ],
    ];

    $this->getJson(route('mobile.tourist.registration'))->assertOk()->assertJsonPath('documentTypes.passport', 'Passport');
    $this->getJson(route('mobile.tourist.account'))->assertUnauthorized();
    $this->postJson(route('mobile.tourist.register'), [...$signup, 'documents' => []])
        ->assertUnprocessable()->assertJsonValidationErrors('documents');
    $token = $this->postJson(route('mobile.tourist.register'), $signup)
        ->assertCreated()->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('user.email', 'mobile@example.test')->assertJsonPath('user.email_verified', false)->json('token');
    expect(MobileTouristSession::query()->sole()->token_hash)->toBe(hash('sha256', $token));
    $this->assertGuest();

    $this->withToken($token)->getJson(route('mobile.tourist.account'))->assertOk()->assertJsonPath('visitQr', null)
        ->assertJsonPath('requiresTravelPreferences', true)
        ->assertJsonPath('origin.municipality', 'Bacolod City')->assertJsonMissingPath('registration_details');
    $this->patchJson(route('mobile.tourist.preferences'), ['activities' => [], 'categories' => []])
        ->assertUnprocessable()->assertJsonValidationErrors('activities');
    $this->getJson(route('mobile.tourist.qr'))->assertForbidden();
    $this->deleteJson(route('mobile.tourist.logout'))->assertNoContent();
    $this->getJson(route('mobile.tourist.account'))->assertUnauthorized();

    $token = $this->postJson(route('mobile.tourist.login'), ['email' => 'Mobile@example.test', 'password' => $password])
        ->assertOk()->assertJsonPath('user.requiresTravelPreferences', true)->json('token');
    $this->withToken($token)->postJson(route('mobile.tourist.verification-notification'))->assertNoContent();
    $user = User::query()->where('email', 'mobile@example.test')->sole();
    $verification = Notification::sent($user, VerifyMobileTouristEmail::class)->last()->toMail($user)->actionUrl;
    $this->flushHeaders()->get($verification)->assertOk()->assertSee('Verify email');
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
    $this->post($verification.'x')->assertForbidden();
    $this->post($verification)->assertOk()->assertSee('Email verified');
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();

    $this->withToken($token)->patchJson(route('mobile.tourist.origin'), [
        'origin' => ['type' => 'foreign', 'country' => 'Japan'],
    ])->assertNoContent();
    $this->getJson(route('mobile.tourist.qr'))->assertForbidden();
    $this->patchJson(route('mobile.tourist.preferences'), ['activities' => ['swimming'], 'categories' => [], 'stay_nights' => '0'])
        ->assertNoContent();
    $today = today('Asia/Manila')->toDateString();
    $this->postJson(route('mobile.tourist.trips'), ['travel_start_date' => $today, 'travel_end_date' => $today])->assertNoContent();
    $this->getJson(route('mobile.tourist.account'))->assertOk()->assertJsonPath('user.email_verified', true)
        ->assertJsonPath('requiresTravelPreferences', false)
        ->assertJsonPath('origin.country', 'Japan')->assertJsonPath('preferences.stay_nights', 0)
        ->assertJsonPath('trips.0.travelStartDate', $today);
    $this->getJson(route('mobile.tourist.qr'))->assertOk()->assertHeader('Content-Type', 'image/png');
    $this->getJson(route('mobile.tourist.reservations'))->assertOk()->assertJsonPath('reservations.data', []);
});

test('mobile authentication limits accounts and honors two-factor recovery and suspension', function () {
    $office = User::factory()->create();
    $this->postJson(route('mobile.tourist.login'), ['email' => $office->email, 'password' => 'password'])
        ->assertUnprocessable()->assertJsonValidationErrors('email');

    $tourist = User::factory()->create();
    $tourist->touristProfile()->create();
    $tourist->forceFill([
        'two_factor_secret' => Fortify::currentEncrypter()->encrypt('JBSWY3DPEHPK3PXP'),
        'two_factor_recovery_codes' => Fortify::currentEncrypter()->encrypt(json_encode(['sample-recovery'])),
        'two_factor_confirmed_at' => now(),
    ])->save();
    $data = ['email' => $tourist->email, 'password' => 'password'];
    $this->postJson(route('mobile.tourist.login'), $data)->assertUnprocessable()->assertJsonValidationErrors('code');
    $token = $this->postJson(route('mobile.tourist.login'), [...$data, 'recovery_code' => 'sample-recovery'])->assertOk()->json('token');
    $this->postJson(route('mobile.tourist.login'), [...$data, 'recovery_code' => 'sample-recovery'])
        ->assertUnprocessable()->assertJsonValidationErrors('recovery_code');

    $tourist->forceFill(['status' => AccountStatus::Suspended])->save();
    $this->withToken($token)->getJson(route('mobile.tourist.account'))->assertUnauthorized();
    $this->postJson(route('mobile.tourist.login'), $data)->assertUnprocessable()->assertJsonValidationErrors('email');
});

test('mobile password recovery sends a link only to tourists and revokes sessions after reset', function () {
    Notification::fake();
    $office = User::factory()->create();
    $tourist = User::factory()->create();
    $tourist->touristProfile()->create();
    $session = MobileTouristSession::issueFor($tourist);

    $this->postJson(route('mobile.tourist.forgot-password'), ['email' => $office->email])->assertNoContent();
    Notification::assertNothingSent();
    $this->postJson(route('mobile.tourist.forgot-password'), ['email' => $tourist->email])->assertNoContent();
    Notification::assertSentTo($tourist, ResetPassword::class);

    $password = 'SampleNewTouristPassword27!';
    $token = Password::broker(config('fortify.passwords'))->createToken($tourist);
    $this->postJson(route('mobile.tourist.reset-password'), [
        'email' => $tourist->email, 'token' => $token, 'password' => $password, 'password_confirmation' => $password,
    ])->assertNoContent();
    $this->withToken($session)->getJson(route('mobile.tourist.account'))->assertUnauthorized();
    $this->postJson(route('mobile.tourist.login'), ['email' => $tourist->email, 'password' => $password])->assertOk();
});
