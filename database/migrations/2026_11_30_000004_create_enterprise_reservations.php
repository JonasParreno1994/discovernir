<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enterprise_offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->string('name', 120);
            $table->string('kind', 20);
            $table->text('description')->nullable();
            $table->decimal('price', 10, 2);
            $table->unsignedSmallInteger('capacity');
            $table->unsignedSmallInteger('units');
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
        });
        Schema::create('enterprise_reservations', function (Blueprint $table) {
            $table->id();
            $table->ulid('reference')->unique();
            $table->foreignId('enterprise_offer_id')->constrained()->restrictOnDelete();
            $table->foreignId('tourist_profile_id')->nullable()->index()->constrained()->nullOnDelete();
            $table->date('starts_on');
            $table->date('ends_on');
            $table->unsignedSmallInteger('units');
            $table->unsignedSmallInteger('guests');
            $table->string('offer_name', 120);
            $table->string('offer_kind', 20);
            $table->decimal('unit_price', 10, 2);
            $table->decimal('total', 15, 2);
            $table->string('status', 20)->default('pending');
            $table->timestampsTz();
            $table->index(['enterprise_offer_id', 'status', 'starts_on', 'ends_on'], 'enterprise_reservation_availability');
        });
        DB::statement("ALTER TABLE enterprise_offers ADD CONSTRAINT enterprise_offer_values CHECK (kind IN ('nightly','day_use') AND price >= 0 AND capacity BETWEEN 1 AND 100 AND units BETWEEN 1 AND 1000)");
        DB::statement("ALTER TABLE enterprise_reservations ADD CONSTRAINT enterprise_reservation_values CHECK (status IN ('pending','confirmed','declined','cancelled') AND ends_on > starts_on AND units > 0 AND guests > 0 AND total >= 0)");
    }

    public function down(): void
    {
        Schema::dropIfExists('enterprise_reservations');
        Schema::dropIfExists('enterprise_offers');
    }
};
