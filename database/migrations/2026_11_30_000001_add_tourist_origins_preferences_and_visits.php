<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tourist_profiles', function (Blueprint $table) {
            $table->jsonb('origin')->nullable();
            $table->jsonb('preferences')->nullable();
            $table->uuid('visit_code')->nullable()->unique();
        });

        Schema::create('tourist_visits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tourist_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->jsonb('origin');
            $table->date('visit_date');
            $table->timestampTz('visited_at');
            $table->unique(['organization_id', 'visit_date', 'tourist_profile_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tourist_visits');
        Schema::table('tourist_profiles', function (Blueprint $table) {
            $table->dropUnique(['visit_code']);
            $table->dropColumn(['origin', 'preferences', 'visit_code']);
        });
    }
};
