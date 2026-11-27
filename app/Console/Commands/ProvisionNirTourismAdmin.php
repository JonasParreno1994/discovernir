<?php

namespace App\Console\Commands;

use App\Actions\ProvisionNirTourismAdministrator;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Validation\ValidationException;

class ProvisionNirTourismAdmin extends Command
{
    protected $signature = 'nir:provision-nir-tourism {email : Existing platform administrator email} {region : Official region PSGC code}';

    protected $description = 'Assign an existing platform administrator to the NIR Tourism regional workspace without changing credentials';

    public function handle(ProvisionNirTourismAdministrator $provision): int
    {
        $email = strtolower(trim((string) $this->argument('email')));
        $user = User::query()->where('email', $email)->first();
        if (! $user) {
            $this->error('The existing administrator account was not found.');

            return self::FAILURE;
        }

        try {
            $membership = $provision->handle($user, (string) $this->argument('region'));
        } catch (ValidationException $exception) {
            $this->error($exception->validator->errors()->first());

            return self::FAILURE;
        }

        $this->info("NIR Tourism assignment ready for {$membership->organization->name}. The existing password was not changed.");

        return self::SUCCESS;
    }
}
