<?php

namespace App\Notifications;

use App\Services\EmailBranding;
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
        $brand = app(EmailBranding::class);
        $organization = $this->organizationName;
        $steps = $this->provincialSetup
            ? ['Open the invitation', 'Set up a new account or confirm your existing one', 'NIR Tourism approves your membership, then you can sign in']
            : ['Open the invitation and sign in with this email address', 'Verify your email address', 'Accept the invitation. An administrator then reviews your membership'];

        return (new MailMessage)
            ->subject("You're invited to join {$organization} on {$brand->name()}")
            ->markdown('notifications::email', [
                'eyebrow' => 'Invitation',
                'preheader' => "Accept your invitation to join {$organization}. It expires in seven days.",
                'highlights' => ['title' => 'How it works', 'items' => $steps, 'numbered' => true],
            ])
            ->greeting("You're invited to join {$organization}")
            ->line("You've been invited to join **{$organization}** on {$brand->name()}, the tourism platform for the {$brand->region()}.")
            ->action('Review invitation', route('invitations.show', ['token' => $this->token]))
            ->line('This invitation expires in seven days.')
            ->line("If you weren't expecting this invitation, you can ignore this email.");
    }
}
