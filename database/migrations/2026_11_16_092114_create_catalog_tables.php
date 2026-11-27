<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catalog_categories', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 20)->index();
            $table->string('name', 120);
            $table->string('slug', 140);
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
            $table->unique(['kind', 'slug']);
        });
        Schema::table('organizations', fn (Blueprint $table) => $table->unique(['id', 'lgu_id']));
        Schema::create('catalog_listings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('lgu_id')->index()->constrained()->restrictOnDelete();
            $table->string('kind', 20)->index();
            $table->string('slug', 220)->unique();
            $table->string('normalized_name', 64);
            $table->unsignedBigInteger('latest_revision_id')->nullable()->index();
            $table->unsignedBigInteger('published_revision_id')->nullable()->index();
            $table->timestampsTz();
            $table->softDeletesTz();
            $table->foreign(['organization_id', 'lgu_id'])->references(['id', 'lgu_id'])->on('organizations')->restrictOnDelete();
            $table->index(['organization_id', 'kind', 'deleted_at']);
        });
        Schema::create('catalog_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('listing_id')->index()->constrained('catalog_listings')->restrictOnDelete();
            $table->unsignedInteger('version');
            $table->unsignedInteger('lock_version')->default(1);
            $table->string('status', 20)->default('draft')->index();
            $table->string('title', 180);
            $table->string('normalized_title', 64)->index();
            $table->jsonb('contributor_ids')->default('[]');
            $table->foreignId('category_id')->index()->constrained('catalog_categories')->restrictOnDelete();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->jsonb('data');
            $table->text('registration_reference')->nullable();
            $table->foreignId('created_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->foreignId('submitted_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampTz('submitted_at')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->text('review_notes')->nullable();
            $table->timestampsTz();
            $table->unique(['listing_id', 'version']);
            $table->unique(['id', 'listing_id']);
            $table->index(['status', 'submitted_at']);
        });
        Schema::table('catalog_listings', function (Blueprint $table) {
            $table->foreign(['latest_revision_id', 'id'])->references(['id', 'listing_id'])->on('catalog_revisions')->restrictOnDelete();
            $table->foreign(['published_revision_id', 'id'])->references(['id', 'listing_id'])->on('catalog_revisions')->restrictOnDelete();
        });
        Schema::create('catalog_media', function (Blueprint $table) {
            $table->id();
            $table->foreignId('listing_id')->index()->constrained('catalog_listings')->restrictOnDelete();
            $table->string('path')->unique();
            $table->string('alt_text', 240);
            $table->string('credit', 240);
            $table->string('license', 40);
            $table->string('source_url', 2048)->nullable();
            $table->unsignedInteger('width');
            $table->unsignedInteger('height');
            $table->unsignedInteger('bytes');
            $table->foreignId('uploaded_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampsTz();
        });
        DB::statement("ALTER TABLE catalog_categories ADD CONSTRAINT category_kind CHECK (kind IN ('attraction','enterprise'))");
        DB::statement("ALTER TABLE catalog_listings ADD CONSTRAINT listing_kind CHECK (kind IN ('attraction','enterprise'))");
        DB::statement('CREATE UNIQUE INDEX catalog_duplicate_name ON catalog_listings(lgu_id, kind, normalized_name) WHERE deleted_at IS NULL');
        DB::statement("ALTER TABLE catalog_revisions ADD CONSTRAINT revision_state CHECK (status IN ('draft','submitted','approved','rejected')), ADD CONSTRAINT revision_coordinates CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)), ADD CONSTRAINT revision_version CHECK (version > 0)");
        DB::statement('CREATE INDEX catalog_revision_geo ON catalog_revisions USING gist (point(longitude::double precision, latitude::double precision)) WHERE latitude IS NOT NULL AND longitude IS NOT NULL');
    }

    public function down(): void
    {
        Schema::dropIfExists('catalog_media');
        Schema::table('catalog_listings', function (Blueprint $table) {
            $table->dropForeign(['latest_revision_id', 'id']);
            $table->dropForeign(['published_revision_id', 'id']);
        });
        Schema::dropIfExists('catalog_revisions');
        Schema::dropIfExists('catalog_listings');
        Schema::table('organizations', fn (Blueprint $table) => $table->dropUnique(['id', 'lgu_id']));
        Schema::dropIfExists('catalog_categories');
    }
};
