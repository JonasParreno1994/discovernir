<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\URL;

class VerifyMobileEnterpriseEmail extends VerifyEmail
{
    public function toMail($notifiable): MailMessage
    {
        return AccountEmails::verifyEmail($notifiable, $this->verificationUrl($notifiable), 'enterprise');
    }

    protected function verificationUrl($notifiable): string
    {
        return URL::temporarySignedRoute(
            'enterprise.mobile-verify',
            now()->addMinutes((int) config('auth.verification.expire', 60)),
            ['user' => $notifiable->getKey(), 'hash' => sha1($notifiable->getEmailForVerification())],
        );
    }
}
