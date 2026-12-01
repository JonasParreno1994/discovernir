<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tourist_trips', function (Blueprint $table) {
            $table->date('travel_start_date')->nullable();
            $table->date('travel_end_date')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('tourist_trips', function (Blueprint $table) {
            $table->dropColumn(['travel_start_date', 'travel_end_date']);
        });
    }
};
