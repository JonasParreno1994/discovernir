<?php

namespace Database\Seeders;

use App\Actions\ProvisionNirTourismAdministrator;
use App\Actions\ProvisionPlatformAdministrator;
use Illuminate\Database\Seeder;

class AdministratorSeeder extends Seeder
{
    public function run(ProvisionPlatformAdministrator $provision, ProvisionNirTourismAdministrator $provisionNir): void
    {
        $administrator = $provision(
            email: (string) config('nir.administrator.email'),
            name: config('nir.administrator.name'),
            password: config('nir.administrator.password'),
            allowExisting: true,
            resetPassword: (bool) config('nir.administrator.reset_password', false),
            allowLocalPassword: (bool) config('nir.administrator.allow_local_password', false),
        );

        $this->command?->info("Administrator ready: {$administrator->email}. Sign in and select the platform organization.");

        $regionPsgcCode = config('nir.administrator.region_psgc_code');
        if (is_string($regionPsgcCode) && trim($regionPsgcCode) !== '') {
            $membership = $provisionNir->handle($administrator, $regionPsgcCode);
            $this->command?->info("NIR Tourism assignment ready: {$membership->organization->name}.");
        }
    }
}
