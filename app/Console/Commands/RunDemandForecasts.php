<?php

namespace App\Console\Commands;

use App\Enums\OrganizationType;
use App\Models\Organization;
use App\Services\DemandForecastRegistry;
use App\Services\LguApplications;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Throwable;

class RunDemandForecasts extends Command
{
    protected $signature = 'forecast:run';

    protected $description = 'Train and register current-month LGU visits forecast candidates and seasonal prediction ranges';

    public function handle(DemandForecastRegistry $registry): int
    {
        $lock = Cache::lock('demand-forecast-run', 3600);
        if (! $lock->get()) {
            $this->info('A forecast run is already in progress.');

            return self::SUCCESS;
        }
        $failed = false;
        try {
            $cutoff = CarbonImmutable::now('Asia/Manila')->startOfMonth();
            $offices = Organization::query()->available()->where('type', OrganizationType::Lgu)
                ->whereHas('lgu', fn ($lgu) => $lgu->where('is_active', true)
                    ->whereHas('province.region', fn ($region) => $region->where('psgc_code', LguApplications::REGION_CODE)))
                ->lazyById();
            foreach ($offices as $office) {
                try {
                    $status = $registry->record($office, $cutoff);
                    $this->line("Office {$office->id} · {$status}");
                } catch (Throwable $error) {
                    report($error);
                    $this->error("Forecast failed for office {$office->id}.");
                    $failed = true;
                }
            }
        } finally {
            $lock->release();
        }

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
