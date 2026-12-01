<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('enterprise_applications', function (Blueprint $table) {
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
        });

        DB::statement('ALTER TABLE enterprise_applications ADD CONSTRAINT enterprise_map_pin CHECK (
            (latitude IS NULL AND longitude IS NULL)
            OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
        )');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE enterprise_applications DROP CONSTRAINT enterprise_map_pin');

        Schema::table('enterprise_applications', function (Blueprint $table) {
            $table->dropColumn(['latitude', 'longitude']);
        });
    }
};
