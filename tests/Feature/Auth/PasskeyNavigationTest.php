<?php

use App\Models\User;
use Illuminate\Support\Facades\Route;

test('cancelled passkey sign in does not redirect a failed password login to JSON', function () {
    $this->get(route('register'))->assertOk();
    $this->getJson(route('passkey.login-options'))->assertOk()->assertJsonStructure(['options' => ['challenge']]);

    // Referrer-Policy is no-referrer, so validation must use the saved page URL.
    $this->post(route('login.store'), ['email' => 'synthetic-login@example.test', 'password' => 'incorrect'])
        ->assertSessionHasErrors('email')
        ->assertRedirect(route('register'));
});

test('passkey confirmation options preserve the password confirmation page', function () {
    $this->actingAs(User::factory()->create());
    $this->get(route('password.confirm'))->assertOk();
    $this->getJson(route('passkey.confirm-options'))->assertOk();

    $this->post(route('password.confirm.store'), ['password' => 'incorrect'])
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('password.confirm'));
});

test('passkey registration options preserve the security page in session history', function () {
    $this->actingAs(User::factory()->create())->withSession(['auth.password_confirmed_at' => time()]);
    $this->get(route('security.edit'))->assertOk();
    $this->getJson(route('passkey.registration-options'))->assertOk()
        ->assertSessionHas('_previous.url', route('security.edit'))
        ->assertSessionHas('_previous.route', 'security.edit');
});

test('normal page visits still update session history', function () {
    $this->get(route('home'))->assertOk()->assertSessionHas('_previous.url', route('home'));
    $this->get(route('super-admin.login'))->assertOk()->assertSessionHas('_previous.url', route('super-admin.login'));
});

test('page session middleware preserves support for session blocking', function () {
    Route::middleware('web')->get('/_test/session-blocking', fn () => response('Session lock acquired'))->block();

    $this->get('/_test/session-blocking')->assertOk()->assertSee('Session lock acquired');
});
