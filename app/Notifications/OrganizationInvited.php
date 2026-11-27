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

    public function __construct(public string $organizationName, public string $token) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)->subject('Discover NIR organization invitation')->line('You have been invited to '.$this->organizationName.'.')->line('Sign in with this email and verify it. Acceptance requests membership approval; it does not immediately grant access.')->action('Review invitation', route('invitations.show', ['token' => $this->token]))->line('This invitation expires in seven days.');
    }
}
