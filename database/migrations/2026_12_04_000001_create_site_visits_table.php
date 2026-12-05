<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_visits', function (Blueprint $table) {
            $table->id();
            // A hash of the browser's anonymous visitor cookie, so repeat visits count once.
            $table->char('visitor_key', 64);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('method', 8);
            $table->string('route_name')->nullable();
            $table->string('path', 255);
            $table->string('activity', 160);
            $table->string('device', 16);
            $table->ipAddress('ip_address')->nullable();
            $table->timestampTz('created_at')->useCurrent()->index();
            $table->index(['visitor_key', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_visits');
    }
};
