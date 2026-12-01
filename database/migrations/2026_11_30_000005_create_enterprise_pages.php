<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enterprise_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->unique()->constrained()->cascadeOnDelete();
            $table->json('content');
            $table->unsignedInteger('version')->default(1);
            $table->timestampsTz();
        });

        Schema::create('enterprise_page_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->cascadeOnDelete();
            $table->uuid('reference')->unique();
            $table->string('alt_text', 200);
            $table->boolean('is_cover')->default(false);
            $table->longText('jpeg');
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enterprise_page_photos');
        Schema::dropIfExists('enterprise_pages');
    }
};
