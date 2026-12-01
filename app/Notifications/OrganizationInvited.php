<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OrganizationInvited extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    private bool $provincialSetup = false;

    public function __construct(public string $organizationName, public string $token, bool $provincialSetup = false)
    {
        $this->provincialSetup = $provincialSetup;
    }

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)->subject('Discover NIR organization invitation')
            ->line('You have been invited to '.$this->organizationName.'.')
            ->line($this->provincialSetup
                ? 'Open the invitation to set up or confirm your account. NIR Tourism will approve your membership before you can sign in.'
                : 'Sign in with this email and verify it. An administrator will review your membership after you accept.')
            ->action('Review invitation', route('invitations.show', ['token' => $this->token]))
            ->line('This invitation expires in seven days.');
    }
}
