<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('metric_definitions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 60);
            $table->unsignedInteger('version');
            $table->string('name', 120);
            $table->string('unit', 40);
            $table->string('aggregation_rule', 30);
            $table->text('definition');
            $table->jsonb('reporting_units');
            $table->timestampsTz();
            $table->unique(['code', 'version']);
        });
        Schema::create('data_sources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->string('agency', 200);
            $table->string('source_type', 40);
            $table->string('document_ref', 240);
            $table->date('collected_at');
            $table->string('authority_status', 30);
            $table->text('methodology');
            $table->text('coverage');
            $table->text('deduplication_method')->nullable();
            $table->string('protocol_hash', 64)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();
            $table->unique(['id', 'organization_id']);
        });
        Schema::create('ingestion_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('source_id')->constrained('data_sources')->restrictOnDelete();
            $table->string('file_hash', 64);
            $table->string('status', 20)->default('preview');
            $table->jsonb('rows');
            $table->unsignedInteger('error_count')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('committed_at')->nullable();
            $table->timestampTz('reversed_at')->nullable();
            $table->text('reversal_reason')->nullable();
            $table->timestampsTz();
            $table->unique(['organization_id', 'source_id', 'file_hash']);
            $table->unique(['id', 'organization_id']);
            $table->foreign(['source_id', 'organization_id'])->references(['id', 'organization_id'])->on('data_sources')->restrictOnDelete();
        });
        Schema::table('catalog_listings', fn (Blueprint $table) => $table->unique(['id', 'lgu_id', 'kind'], 'catalog_arrival_entity_key'));
        Schema::create('arrival_observations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('lgu_id')->constrained()->restrictOnDelete();
            $table->foreignId('metric_definition_id')->constrained()->restrictOnDelete();
            $table->foreignId('source_id')->constrained('data_sources')->restrictOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained('ingestion_batches')->restrictOnDelete();
            $table->foreignId('listing_id')->nullable()->constrained('catalog_listings')->restrictOnDelete();
            $table->string('reporting_unit', 30);
            $table->string('visitor_origin', 20)->default('all');
            $table->date('period_start');
            $table->date('period_end');
            $table->string('grain', 20);
            $table->bigInteger('value');
            $table->string('status', 20)->default('draft');
            $table->unsignedInteger('lock_version')->default(1);
            $table->unsignedInteger('revision')->default(1);
            $table->foreignId('replaces_id')->nullable()->constrained('arrival_observations')->restrictOnDelete();
            $table->text('correction_reason')->nullable();
            $table->jsonb('quality_flags')->default('[]');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('submitted_at')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->text('review_notes')->nullable();
            $table->text('void_reason')->nullable();
            $table->timestampsTz();
            $table->index(['lgu_id', 'period_start']);
            $table->index(['organization_id', 'status']);
            $table->index(['lgu_id', 'metric_definition_id', 'reporting_unit', 'period_start', 'period_end'], 'arrival_duplicate_lookup');
            $table->foreign(['organization_id', 'lgu_id'])->references(['id', 'lgu_id'])->on('organizations')->restrictOnDelete();
            $table->foreign(['source_id', 'organization_id'])->references(['id', 'organization_id'])->on('data_sources')->restrictOnDelete();
            $table->foreign(['batch_id', 'organization_id'])->references(['id', 'organization_id'])->on('ingestion_batches')->restrictOnDelete();
            $table->foreign(['listing_id', 'lgu_id', 'reporting_unit'])->references(['id', 'lgu_id', 'kind'])->on('catalog_listings')->restrictOnDelete();
            $table->unique(['id', 'organization_id', 'lgu_id'], 'arrival_tenant_revision_key');
            $table->foreign(['replaces_id', 'organization_id', 'lgu_id'])->references(['id', 'organization_id', 'lgu_id'])->on('arrival_observations')->restrictOnDelete();
        });
        Schema::create('reporting_grants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('lgu_id')->constrained()->restrictOnDelete();
            $table->foreignId('grantee_id')->index()->constrained('organizations')->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('authority_reference');
            $table->timestampTz('expires_at');
            $table->timestampTz('revoked_at')->nullable();
            $table->timestampsTz();
            $table->foreign(['organization_id', 'lgu_id'])->references(['id', 'lgu_id'])->on('organizations')->restrictOnDelete();
        });
        DB::statement("ALTER TABLE metric_definitions ADD CONSTRAINT metric_rule CHECK (aggregation_rule IN ('additive_events','non_additive')), ADD CONSTRAINT metric_version CHECK (version > 0)");
        DB::statement("ALTER TABLE arrival_observations ADD CONSTRAINT arrival_status CHECK (status IN ('draft','submitted','verified','rejected','corrected','voided')), ADD CONSTRAINT arrival_count CHECK (value BETWEEN 0 AND 1000000000000), ADD CONSTRAINT arrival_period CHECK (period_start <= period_end), ADD CONSTRAINT arrival_entity CHECK ((reporting_unit = 'lgu' AND listing_id IS NULL) OR (reporting_unit IN ('attraction','enterprise') AND listing_id IS NOT NULL)), ADD CONSTRAINT arrival_origin CHECK (visitor_origin IN ('all','domestic','international')), ADD CONSTRAINT arrival_grain CHECK (grain IN ('daily','monthly','annual')), ADD CONSTRAINT arrival_revision CHECK (revision > 0 AND lock_version > 0 AND (replaces_id IS NULL OR replaces_id <> id))");
        DB::statement("CREATE UNIQUE INDEX arrival_pending_correction ON arrival_observations(replaces_id) WHERE status IN ('draft','submitted','verified')");
        DB::statement('CREATE UNIQUE INDEX active_reporting_grant ON reporting_grants(organization_id,grantee_id) WHERE revoked_at IS NULL');
        DB::statement("ALTER TABLE ingestion_batches ADD CONSTRAINT ingestion_status CHECK (status IN ('preview','committed','reversed'))");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('reporting_grants');
        Schema::dropIfExists('arrival_observations');
        Schema::table('catalog_listings', fn (Blueprint $table) => $table->dropUnique('catalog_arrival_entity_key'));
        Schema::dropIfExists('ingestion_batches');
        Schema::dropIfExists('data_sources');
        Schema::dropIfExists('metric_definitions');
    }
};
