<?php

namespace App\Listeners;

use App\Models\User;
use App\Services\Audit;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Events\RecoveryCodeReplaced;
use Laravel\Fortify\Events\RecoveryCodesGenerated;
use Laravel\Fortify\Events\TwoFactorAuthenticationConfirmed;
use Laravel\Fortify\Events\TwoFactorAuthenticationDisabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationEnabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;
use Laravel\Passkeys\Events\PasskeyDeleted;
use Laravel\Passkeys\Events\PasskeyRegistered;

class RecordAuthenticationEvent
{
    public function __construct(private Audit $audit) {}

    public function record(Login|Logout|Failed|PasswordReset|Registered|Verified|TwoFactorAuthenticationEnabled|TwoFactorAuthenticationConfirmed|TwoFactorAuthenticationDisabled|PasskeyRegistered|PasskeyDeleted|RecoveryCodesGenerated|RecoveryCodeReplaced|TwoFactorAuthenticationFailed $event): void
    {
        $user = $event->user ?? null;
        if ($event instanceof Login && $user instanceof User && ! User::query()->whereKey($user->id)->where('status', 'active')->exists()) {
            $this->audit->record($user, 'auth.suspended_login_denied');
            Auth::guard($event->guard)->logout();
            if (request()->hasSession()) {
                request()->session()->invalidate();
                request()->session()->regenerateToken();
            }
            throw ValidationException::withMessages(['email' => trans('auth.failed')]);
        }
        $action = match ($event::class) {
            Login::class => 'auth.login',Logout::class => 'auth.logout',Failed::class => 'auth.failed',PasswordReset::class => 'auth.password_reset',
            Registered::class => 'auth.registered',Verified::class => 'auth.email_verified',TwoFactorAuthenticationEnabled::class => 'auth.mfa_enabled',
            TwoFactorAuthenticationConfirmed::class => 'auth.mfa_confirmed',TwoFactorAuthenticationDisabled::class => 'auth.mfa_disabled',PasskeyRegistered::class => 'auth.passkey_registered',PasskeyDeleted::class => 'auth.passkey_deleted',
            RecoveryCodesGenerated::class => 'auth.recovery_codes_generated',RecoveryCodeReplaced::class => 'auth.recovery_code_used',default => 'auth.mfa_failed',
        };
        $this->audit->record($user instanceof User ? $user : null, $action);
    }
}
