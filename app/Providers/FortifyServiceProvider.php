<?php

namespace App\Providers;

use App\Actions\Fortify\ResetUserPassword;
use App\Enums\LguApplicationStatus;
use App\Models\LguApplication;
use App\Models\User;
use App\Services\OrganizationContext;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Fortify;
use Laravel\Passkeys\Contracts\PasskeyUser;
use Laravel\Passkeys\Passkeys;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Fortify::authenticateUsing(function (Request $request) {
            return (new Timebox)->call(function () use ($request) {
                $user = User::query()->where('email', strtolower((string) $request->input('email')))->where('status', 'active')->first();
                if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
                    return null;
                }
                $admin = $request->routeIs('super-admin.login.store');
                $context = app(OrganizationContext::class);
                if ($request->routeIs('tourist.login.store')) {
                    if (! $user->touristProfile()->exists()) {
                        return null;
                    }
                    $context->startTouristPortal();
                } elseif ($request->routeIs('enterprise.login')) {
                    $context->startEnterprisePortal($user);
                } elseif (! $context->startPortalSession($user, $admin)) {
                    if (! $admin) {
                        $status = LguApplication::query()->where('user_id', $user->id)->latest('id')->value('status');
                        $message = match ($status) {
                            LguApplicationStatus::Pending => 'Your application is awaiting NIR Tourism approval.',
                            LguApplicationStatus::Rejected => 'NIR Tourism declined your application. Contact the tourism office for details.',
                            default => null,
                        };
                        if ($message) {
                            throw ValidationException::withMessages(['email' => $message]);
                        }
                    }

                    return null;
                }

                $request->merge(['remember' => false]);
                if (Hash::needsRehash($user->password)) {
                    $user->update(['password' => (string) $request->input('password')]);
                }

                return $user;
            }, 200000);
        });
        Passkeys::authorizeLoginUsing(function (Request $request, PasskeyUser $user): bool {
            $request->merge(['remember' => false]);

            return $user instanceof User && app(OrganizationContext::class)
                ->startPortalSession($user, $request->routeIs('super-admin.passkey.login'));
        });
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn () => redirect(route('register').'#sign-in'));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
            'portal' => app(OrganizationContext::class)->portal(),
        ]));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('registration', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
        RateLimiter::for('password-recovery', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
        RateLimiter::for('login', function (Request $request) {
            $username = $request->input(Fortify::username());
            $throttleKey = Str::transliterate(Str::lower(is_string($username) ? $username : '').'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }
}
