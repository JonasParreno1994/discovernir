<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tourist_visits', function (Blueprint $table) {
            $table->text('guest_name')->nullable();
            $table->text('companion_names')->nullable();
            $table->string('visit_type', 16)->nullable();
            $table->timestampTz('checked_out_at')->nullable();
            $table->index(['organization_id', 'tourist_profile_id']);
        });
    }

    public function down(): void
    {
        Schema::table('tourist_visits', function (Blueprint $table) {
            $table->dropIndex(['organization_id', 'tourist_profile_id']);
            $table->dropColumn(['guest_name', 'companion_names', 'visit_type', 'checked_out_at']);
        });
    }
};
