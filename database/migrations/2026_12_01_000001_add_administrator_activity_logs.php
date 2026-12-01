<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->ipAddress('ip_address')->nullable();
        });

        Schema::create('cache_logs', function (Blueprint $table) {
            $table->id();
            $table->string('operation', 32);
            $table->string('store')->nullable();
            $table->timestampTz('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cache_logs');
        Schema::table('audit_logs', fn (Blueprint $table) => $table->dropColumn('ip_address'));
    }
};
