<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered()
    {
        $this->get(route('login'))->assertRedirect(route('register').'#sign-in');
        $this->get(route('super-admin.login'))->assertOk();
    }

    public function test_users_can_authenticate_using_the_login_screen()
    {
        $user = tenantMember()->user;

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_existing_super_admin_can_sign_in_and_verify_before_accessing_admin_pages(): void
    {
        Notification::fake();
        $user = platformMember()->user;
        $user->forceFill(['email_verified_at' => null])->save();

        $this->post(route('super-admin.login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticatedAs($user);
        $this->get(route('dashboard'))->assertRedirectToRoute('verification.notice');
        $this->getJson(route('admin.accounts.index'))->assertForbidden();
        $this->get(route('verification.notice'))->assertOk();
        $this->post(route('verification.send'))->assertSessionHas('status', 'verification-link-sent');

        Notification::assertSentTo($user, VerifyEmail::class, function (VerifyEmail $notification) use ($user) {
            $this->get($notification->toMail($user)->actionUrl)->assertRedirect();

            return true;
        });

        $this->actingAs($user->fresh())->get(route('admin.accounts.index'))->assertOk();
    }

    public function test_users_with_legacy_two_factor_data_can_sign_in_with_their_password()
    {
        $user = User::factory()->withTwoFactor()->create();
        tenantMember()->update(['user_id' => $user->id]);

        $response = $this->post(route('login'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('dashboard', absolute: false));
        $response->assertSessionMissing('login.id');
        $this->assertAuthenticatedAs($user);
    }

    public function test_two_factor_setup_and_challenge_endpoints_are_removed()
    {
        $this->assertFalse(Features::canManageTwoFactorAuthentication());
        $this->actingAs(User::factory()->create());
        foreach (['/two-factor-challenge', '/user/two-factor-qr-code', '/user/two-factor-secret-key', '/user/two-factor-recovery-codes'] as $path) {
            $this->getJson($path)->assertNotFound();
        }
        $this->postJson('/user/two-factor-authentication')->assertNotFound();
        $this->postJson('/user/confirmed-two-factor-authentication', ['code' => '123456'])->assertNotFound();
        $this->deleteJson('/user/two-factor-authentication')->assertNotFound();
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $response->assertRedirect(route('home'));

        $this->assertGuest();
    }

    public function test_users_are_rate_limited()
    {
        $user = User::factory()->create();

        RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $response->assertTooManyRequests();
    }
}
