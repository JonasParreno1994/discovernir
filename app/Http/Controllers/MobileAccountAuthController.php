<?php

namespace App\Http\Controllers;

use App\Enums\AccountStatus;
use App\Models\MobileAccountSession;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Auth\Events\Verified;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Timebox;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Actions\CompletePasswordReset;
use Laravel\Fortify\Contracts\ResetsUserPasswords;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

abstract class MobileAccountAuthController extends Controller
{
    /** @return class-string<MobileAccountSession> */
    abstract protected function sessionModel(): string;

    abstract protected function sendVerification(User $user): void;

    public function login(Request $request, Audit $audit): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string'],
            'code' => ['nullable', 'string', 'max:10', 'prohibits:recovery_code'],
            'recovery_code' => ['nullable', 'string', 'max:100'],
        ]);
        $session = $this->sessionModel();
        $user = (new Timebox)->call(function () use ($data, $session) {
            $user = User::query()->where('email', strtolower($data['email']))->where('status', AccountStatus::Active)->first();

            return $user && $session::eligibleForPortal($user) && Hash::check($data['password'], $user->password) ? $user : null;
        }, 200000);
        if (! $user) {
            $audit->record(null, 'auth.failed');
            throw ValidationException::withMessages(['email' => trans('auth.failed')]);
        }

        [$user, $token] = DB::transaction(function () use ($user, $data, $audit, $session) {
            $current = User::query()->lockForUpdate()->find($user->id);
            if (! $current || $current->status !== AccountStatus::Active || $current->password !== $user->password || ! $session::eligibleForPortal($current)) {
                throw ValidationException::withMessages(['email' => trans('auth.failed')]);
            }

            $this->verifyTwoFactor($current, $data['code'] ?? null, $data['recovery_code'] ?? null);
            if (Hash::needsRehash($current->password)) {
                $current->update(['password' => $data['password']]);
            }
            $audit->record($current, 'auth.login');

            return [$current, $session::issueFor($current)];
        });

        return response()->json(['token' => $token, 'user' => static::userData($user)]);
    }

    public function logout(Request $request, Audit $audit): Response
    {
        $model = $this->sessionModel();
        $session = $request->attributes->get($model);
        if ($session instanceof $model) {
            $session->delete();
            $audit->record($request->user(), 'auth.logout');
        }

        return response()->noContent();
    }

    public function resendVerification(Request $request): Response
    {
        $user = $request->user();
        if (! $user->hasVerifiedEmail()) {
            $this->sendVerification($user);
        }

        return response()->noContent();
    }

    public function verifyEmail(Request $request, User $user, string $hash): Response
    {
        $session = $this->sessionModel();
        $verified = DB::transaction(function () use ($request, $user, $hash, $session): bool {
            if ($request->isMethod('POST')) {
                $user = User::query()->lockForUpdate()->findOrFail($user->id);
            }
            abort_unless($user->status === AccountStatus::Active && $session::eligibleForPortal($user)
                && hash_equals(sha1($user->getEmailForVerification()), $hash), 403);
            if ($request->isMethod('POST') && ! $user->hasVerifiedEmail() && $user->markEmailAsVerified()) {
                event(new Verified($user));
            }

            return $user->hasVerifiedEmail();
        });

        return response()->view('auth.verify-mobile-tourist', [
            'verified' => $verified,
            'enterprise' => $request->routeIs('enterprise.mobile-verify'),
        ]);
    }

    public function forgotPassword(Request $request): Response
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:255']]);
        rescue(fn () => Password::broker(config('fortify.passwords'))->sendResetLink($this->passwordCredentials($data['email'])));

        return response()->noContent();
    }

    public function resetPassword(Request $request, ResetsUserPasswords $passwords, CompletePasswordReset $complete): Response
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'token' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
            'password_confirmation' => ['required', 'string'],
        ]);
        $status = Password::broker(config('fortify.passwords'))->reset([
            ...$data,
            ...$this->passwordCredentials($data['email']),
        ], function (User $user) use ($data, $passwords, $complete): void {
            $passwords->reset($user, $data);
            $complete(app(StatefulGuard::class), $user);
        });
        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => trans($status)]);
        }

        return response()->noContent();
    }

    /** @return array{id:int,name:string,email:string,email_verified:bool} */
    public static function userData(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'email_verified' => $user->hasVerifiedEmail()];
    }

    private function verifyTwoFactor(User $user, ?string $code, ?string $recoveryCode): void
    {
        if (! $user->hasEnabledTwoFactorAuthentication()) {
            return;
        }

        if ($recoveryCode !== null) {
            foreach ($user->recoveryCodes() as $candidate) {
                if (hash_equals($candidate, $recoveryCode)) {
                    $user->replaceRecoveryCode($candidate);

                    return;
                }
            }

            throw ValidationException::withMessages(['recovery_code' => 'The recovery code is invalid.']);
        }

        if ($code === null || ! app(TwoFactorAuthenticationProvider::class)->verify(Fortify::currentEncrypter()->decrypt($user->two_factor_secret), $code)) {
            throw ValidationException::withMessages(['code' => $code === null ? 'Enter your two-factor authentication code.' : 'The authentication code is invalid.']);
        }
    }

    /** @return array<string|int, mixed> */
    protected function passwordCredentials(string $email): array
    {
        return ['email' => strtolower($email), 'status' => AccountStatus::Active->value];
    }
}
