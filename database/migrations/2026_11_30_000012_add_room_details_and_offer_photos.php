<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('enterprise_offers', function (Blueprint $table) {
            $table->string('bed_setup', 160)->nullable();
            $table->unsignedSmallInteger('area_sqm')->nullable();
            $table->text('amenities')->nullable();
        });

        Schema::create('enterprise_offer_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('enterprise_offer_id')->constrained()->cascadeOnDelete();
            $table->index('enterprise_offer_id');
            $table->text('jpeg');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enterprise_offer_photos');
        Schema::table('enterprise_offers', fn (Blueprint $table) => $table->dropColumn(['bed_setup', 'area_sqm', 'amenities']));
    }
};
