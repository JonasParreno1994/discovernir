<?php

namespace Database\Seeders;

use App\Services\ArrivalDictionary;
use Illuminate\Database\Seeder;

class MetricDefinitionSeeder extends Seeder
{
    public function run(ArrivalDictionary $dictionary): void
    {
        $dictionary->seed();
    }
}
