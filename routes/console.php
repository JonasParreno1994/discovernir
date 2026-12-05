<?php

use App\Models\MobileEnterpriseSession;
use App\Models\MobileTouristSession;
use App\Models\SiteVisit;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('forecast:run')->dailyAt('00:15')->timezone('Asia/Manila')->withoutOverlapping();
Schedule::command('model:prune', ['--model' => [SiteVisit::class]])->dailyAt('01:30')->timezone('Asia/Manila');
Schedule::command('model:prune', ['--model' => [MobileTouristSession::class, MobileEnterpriseSession::class]])->daily();
