<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tourist_trips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tourist_profile_id')->constrained()->cascadeOnDelete();
            $table->text('companions');
            $table->timestampsTz();
            $table->index(['tourist_profile_id', 'id']);
        });
        Schema::table('tourist_visits', function (Blueprint $table) {
            $table->foreignId('tourist_trip_id')->nullable()->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tourist_visits', function (Blueprint $table) {
            $table->dropConstrainedForeignId('tourist_trip_id');
        });
        Schema::dropIfExists('tourist_trips');
    }
};
