<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('landing_page_settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('id')->primary();
            $table->jsonb('content');
            $table->uuid('logo_version')->nullable();
            $table->text('logo_png')->nullable();
            $table->timestampsTz();
        });

        DB::table('landing_page_settings')->insert(['id' => 1, 'content' => '{}']);
    }

    public function down(): void
    {
        Schema::dropIfExists('landing_page_settings');
    }
};
