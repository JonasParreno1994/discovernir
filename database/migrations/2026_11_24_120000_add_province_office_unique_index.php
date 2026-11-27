<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $duplicateProvinceExists = DB::table('organizations')
            ->select('province_id')
            ->where('type', 'province')
            ->whereNotNull('province_id')
            ->groupBy('province_id')
            ->havingRaw('COUNT(*) > 1')
            ->exists();

        if ($duplicateProvinceExists) {
            throw new RuntimeException('Resolve duplicate Provincial Tourism organizations before adding the province-office uniqueness constraint. No records were changed.');
        }

        $duplicateRegionExists = DB::table('organizations')
            ->select('region_id')
            ->where('type', 'region')
            ->whereNotNull('region_id')
            ->groupBy('region_id')
            ->havingRaw('COUNT(*) > 1')
            ->exists();

        if ($duplicateRegionExists) {
            throw new RuntimeException('Resolve duplicate regional Tourism organizations before adding the region-office uniqueness constraint. No records were changed.');
        }

        DB::statement("CREATE UNIQUE INDEX organizations_province_office_unique ON organizations(province_id) WHERE type = 'province'");
        DB::statement("CREATE UNIQUE INDEX organizations_region_office_unique ON organizations(region_id) WHERE type = 'region'");
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS organizations_province_office_unique');
        DB::statement('DROP INDEX IF EXISTS organizations_region_office_unique');
    }
};
