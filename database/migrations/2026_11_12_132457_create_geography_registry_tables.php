<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('geography_imports', function (Blueprint $table) {
            $table->id();
            $table->date('release_date')->unique();
            $table->text('source_url');
            $table->string('checksum', 64);
            $table->jsonb('row_counts');
            $table->boolean('is_fixture')->default(false);
            $table->timestampTz('imported_at');
            $table->timestampsTz();
        });
        Schema::create('regions', function (Blueprint $table) {
            $table->id();
            $table->string('psgc_code', 10)->unique();
            $table->string('name');
            $table->foreignId('geography_import_id')->index()->constrained()->restrictOnDelete();
            $table->timestampsTz();
        });
        Schema::create('provinces', function (Blueprint $table) {
            $table->id();
            $table->foreignId('region_id')->index()->constrained()->restrictOnDelete();
            $table->string('psgc_code', 10)->unique();
            $table->string('name');
            $table->foreignId('geography_import_id')->index()->constrained()->restrictOnDelete();
            $table->timestampsTz();
        });
        Schema::create('lgus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('province_id')->index()->constrained()->restrictOnDelete();
            $table->string('psgc_code', 10)->unique();
            $table->string('name');
            $table->string('classification', 40)->index();
            $table->boolean('independent_admin_status')->default(false);
            $table->foreignId('geography_import_id')->index()->constrained()->restrictOnDelete();
            $table->timestampsTz();
        });
        Schema::create('barangays', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lgu_id')->index()->constrained()->restrictOnDelete();
            $table->string('psgc_code', 10)->unique();
            $table->string('name');
            $table->foreignId('geography_import_id')->index()->constrained()->restrictOnDelete();
            $table->timestampsTz();
        });
        DB::statement("ALTER TABLE lgus ADD CONSTRAINT lgu_classification CHECK (classification IN ('municipality','component_city','highly_urbanized_city','independent_component_city')), ADD CONSTRAINT lgu_independence CHECK (independent_admin_status = (classification IN ('highly_urbanized_city','independent_component_city')))");
        // Fixed schema identifiers only; no user input is interpolated.
        foreach (['regions', 'provinces', 'lgus', 'barangays'] as $table) {
            DB::statement("ALTER TABLE {$table} ADD CONSTRAINT {$table}_code_format CHECK (psgc_code ~ '^[0-9]{10}$')");
        }
    }

    public function down(): void
    {
        foreach (['barangays', 'lgus', 'provinces', 'regions', 'geography_imports'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
