<?php

namespace App\Providers;

use App\Listeners\RecordCacheEvent;
use App\Notifications\AccountEmails;
use App\Services\EmailBranding;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(EmailBranding::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureEmails();
        Event::listen('cache:cleared', [RecordCacheEvent::class, 'cleared']);
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }

    /**
     * Use the branded content and logo for account emails.
     */
    protected function configureEmails(): void
    {
        VerifyEmail::toMailUsing(AccountEmails::verifyEmail(...));
        ResetPassword::toMailUsing(AccountEmails::resetPassword(...));
        Event::listen(MessageSending::class, fn (MessageSending $event) => $this->app->make(EmailBranding::class)->embedLogo($event->message));
    }
}
