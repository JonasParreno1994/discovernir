<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organizations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('type', 30)->index();
            $table->foreignId('region_id')->nullable()->index()->constrained()->restrictOnDelete();
            $table->foreignId('province_id')->nullable()->index()->constrained()->restrictOnDelete();
            $table->foreignId('lgu_id')->nullable()->index()->constrained()->restrictOnDelete();
            $table->string('verification_status', 20)->default('pending')->index();
            $table->boolean('is_active')->default(false)->index();
            $table->foreignId('verified_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampTz('verified_at')->nullable();
            $table->string('contact_email')->nullable();
            $table->string('contact_phone', 50)->nullable();
            $table->text('description')->nullable();
            $table->timestampsTz();
        });
        DB::statement("ALTER TABLE organizations ADD CONSTRAINT organization_scope CHECK (
            (type IN ('platform','research') AND region_id IS NULL AND province_id IS NULL AND lgu_id IS NULL) OR
            (type = 'region' AND region_id IS NOT NULL AND province_id IS NULL AND lgu_id IS NULL) OR
            (type = 'province' AND province_id IS NOT NULL AND region_id IS NULL AND lgu_id IS NULL) OR
            (type IN ('lgu','enterprise') AND lgu_id IS NOT NULL AND region_id IS NULL AND province_id IS NULL)
        ), ADD CONSTRAINT organization_verification CHECK (verification_status IN ('pending','verified','rejected'))");
        DB::statement("CREATE UNIQUE INDEX organizations_lgu_office_unique ON organizations(lgu_id) WHERE type = 'lgu'");
        DB::statement("CREATE UNIQUE INDEX organizations_platform_unique ON organizations(type) WHERE type = 'platform'");
        Schema::create('organization_memberships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->index()->constrained()->cascadeOnDelete();
            $table->foreignId('lgu_id')->nullable()->index()->constrained()->restrictOnDelete();
            $table->string('role', 40)->index();
            $table->string('status', 20)->default('pending')->index();
            $table->foreignId('approved_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestampTz('approved_at')->nullable();
            $table->timestampsTz();
            $table->unique(['organization_id', 'user_id']);
        });
        DB::statement("ALTER TABLE organization_memberships ADD CONSTRAINT membership_status CHECK (status IN ('pending','approved','suspended','rejected')), ADD CONSTRAINT membership_role CHECK (role IN ('platform_admin','regional_analyst','provincial_analyst','lgu_admin','lgu_staff','enterprise_owner','enterprise_staff','researcher'))");
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->foreignId('organization_id')->nullable()->index()->constrained()->nullOnDelete();
            $table->string('action')->index();
            $table->string('subject_type')->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->jsonb('metadata')->nullable();
            $table->timestampTz('created_at')->useCurrent()->index();
            $table->index(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('organization_memberships');
        Schema::dropIfExists('organizations');
    }
};
