<?php

namespace App\Console\Commands;

use App\Actions\ProvisionPlatformAdministrator;
use App\Enums\AccountStatus;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class BootstrapPlatformAdmin extends Command
{
    protected $signature = 'nir:bootstrap-admin {email} {--name=} {--existing : Explicitly promote an existing account without resetting its password}';

    protected $description = 'Provision a verified technical administrator using a hidden password prompt';

    public function handle(ProvisionPlatformAdministrator $provision): int
    {
        $email = strtolower((string) $this->argument('email'));
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('A valid email is required.');

            return self::FAILURE;
        }
        $user = User::query()->where('email', $email)->first();
        if ($user && ! $this->option('existing')) {
            $this->error('Account exists; use --existing to explicitly promote it.');

            return self::FAILURE;
        }
        if (! $user && $this->option('existing')) {
            $this->error('Account does not exist.');

            return self::FAILURE;
        }
        if ($user && $user->status !== AccountStatus::Active) {
            $this->error('Suspended accounts must be restored by an active administrator.');

            return self::FAILURE;
        }
        $data = [];
        if (! $user) {
            $data = ['name' => (string) ($this->option('name') ?: $this->ask('Administrator name')), 'email' => $email,
                'password' => $this->secret('Password (12+ characters, mixed case, numbers and symbols)'), 'password_confirmation' => $this->secret('Confirm password')];
            $validator = Validator::make($data, ['name' => ['required', 'string', 'max:255'], 'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()]]);
            if ($validator->fails()) {
                $this->error('Name/password validation failed. No account was created.');

                return self::FAILURE;
            }
        }
        try {
            $provision(email: $email, name: $data['name'] ?? null, password: $data['password'] ?? null, allowExisting: (bool) $this->option('existing'));
        } catch (ValidationException $exception) {
            $this->error($exception->validator->errors()->first());

            return self::FAILURE;
        }
        $this->info('Administrator provisioned. Sign in and select the platform organization.');

        return self::SUCCESS;
    }
}
