<?php

namespace App\Notifications;

use App\Enums\LguApplicationStatus;
use App\Models\User;
use App\Services\EmailBranding;
use Illuminate\Contracts\Auth\CanResetPassword;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * Branded content for Laravel's built-in verification and password reset emails.
 * Registered in AppServiceProvider through VerifyEmail::toMailUsing() and
 * ResetPassword::toMailUsing().
 */
class AccountEmails
{
    public static function verifyEmail(object $notifiable, string $url, ?string $audience = null): MailMessage
    {
        $site = app(EmailBranding::class)->name();
        $user = $notifiable instanceof User ? $notifiable : null;
        $name = self::name($user);
        $welcome = $name === null ? "Welcome to {$site}!" : "Welcome to {$site}, {$name}!";
        $confirm = $user ? "Please confirm that **{$user->email}** is your email address" : 'Please confirm your email address';
        $minutes = (int) config('auth.verification.expire', 60);

        $content = match ($audience ?? self::audience($user)) {
            'tourist' => [
                'eyebrow' => 'Tourist account',
                'greeting' => $welcome,
                'intro' => "Thanks for registering as a tourist. {$confirm} to finish setting up your account.",
                'preheader' => 'Confirm your email to unlock your visit QR code.',
                'highlights' => ['title' => 'Once you are verified, you can', 'items' => [
                    'Show your visit QR code when you check in at partner establishments',
                    'Plan trips and keep your travel companions in one place',
                    'Get destination recommendations that match your travel preferences',
                ]],
            ],
            'enterprise' => [
                'eyebrow' => 'Enterprise account',
                'greeting' => $welcome,
                'intro' => "Thanks for registering your business. Your application was sent to the LGU you selected for review. {$confirm}.",
                'preheader' => 'Confirm your email while the LGU reviews your application.',
                'highlights' => ['title' => 'After the LGU approves your application, you can', 'items' => [
                    'Set up your business page and photos',
                    'List your rooms and offers, and respond to reservations',
                    'Check in guests by scanning their visit QR code',
                ]],
            ],
            'lgu' => [
                'eyebrow' => 'LGU tourism office',
                'greeting' => $name === null ? 'Your application is approved' : "Your application is approved, {$name}",
                'intro' => 'NIR Tourism approved your application'.(($lgu = self::approvedLgu($user)) ? " for **{$lgu}**" : '')
                    .". {$confirm} to start using your LGU dashboard.",
                'preheader' => 'Confirm your email to start using your LGU dashboard.',
                'highlights' => ['title' => 'Your LGU dashboard includes', 'items' => [
                    'Tourism spots, activities, local products and your public gallery',
                    'Reviews of enterprise applications and tourism listings',
                    'Tourist arrival records and reports',
                ]],
            ],
            default => [
                'eyebrow' => 'Email verification',
                'greeting' => 'Confirm your email address',
                'intro' => ($name === null ? 'Hi there' : "Hi {$name}").". {$confirm} for your {$site} account.",
                'preheader' => "Confirm your email address for your {$site} account.",
                'highlights' => [],
            ],
        };

        return (new MailMessage)
            ->subject("Verify your email for {$site}")
            ->markdown('notifications::email', [
                'eyebrow' => $content['eyebrow'],
                'preheader' => $content['preheader'],
                'highlights' => $content['highlights'],
            ])
            ->greeting($content['greeting'])
            ->line($content['intro'])
            ->action('Verify email address', $url)
            ->line("This link expires in {$minutes} minutes. If it expires, sign in and request a new one.")
            ->line("If you didn't create an account with {$site}, you can ignore this email.");
    }

    public static function resetPassword(CanResetPassword $notifiable, string $token): MailMessage
    {
        $site = app(EmailBranding::class)->name();
        $email = $notifiable->getEmailForPasswordReset();
        $name = self::name($notifiable instanceof User ? $notifiable : null);
        $minutes = (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60);
        $url = url(route('password.reset', ['token' => $token, 'email' => $email], false));

        return (new MailMessage)
            ->subject("Reset your {$site} password")
            ->markdown('notifications::email', [
                'eyebrow' => 'Account security',
                'preheader' => "Use this link to choose a new password. It expires in {$minutes} minutes.",
            ])
            ->greeting('Reset your password')
            ->line(($name === null ? 'Hi there' : "Hi {$name}").", we received a request to reset the password for the {$site} account linked to **{$email}**.")
            ->action('Choose a new password', $url)
            ->line("This link expires in {$minutes} minutes.")
            ->line("If you didn't ask to reset your password, you can ignore this email. Your password won't change.");
    }

    private static function name(?User $user): ?string
    {
        $name = trim((string) $user?->name);

        return $name === '' ? null : $name;
    }

    private static function audience(?User $user): string
    {
        return match (true) {
            $user === null => 'account',
            $user->touristProfile()->exists() => 'tourist',
            $user->enterpriseApplications()->exists() => 'enterprise',
            $user->lguApplications()->where('status', LguApplicationStatus::Approved)->exists() => 'lgu',
            default => 'account',
        };
    }

    private static function approvedLgu(?User $user): ?string
    {
        return $user?->lguApplications()->where('status', LguApplicationStatus::Approved)
            ->latest('id')->with('lgu:id,name')->first()?->lgu?->name;
    }
}
