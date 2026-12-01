<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enterprise_applications', function (Blueprint $table) {
            $table->id();
            $table->ulid('reference')->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('lgu_id')->constrained()->restrictOnDelete();
            $table->foreignId('barangay_id')->constrained()->restrictOnDelete();
            $table->foreignId('category_id')->constrained('catalog_categories')->restrictOnDelete();
            $table->foreignId('organization_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->foreignId('directory_listing_id')->nullable()->unique()->constrained('catalog_listings')->restrictOnDelete();
            $table->string('status', 24)->default('pending');
            $table->unsignedInteger('version')->default(1);
            $table->string('legal_name', 180);
            $table->string('trade_name', 180);
            $table->string('establishment_type', 120);
            $table->string('address', 500);
            $table->string('business_phone', 50)->nullable();
            $table->string('business_email')->nullable();
            $table->string('representative_name', 180);
            $table->string('representative_position', 120);
            $table->string('representative_phone', 50);
            $table->string('submission_email');
            $table->string('permit_number', 120)->nullable();
            $table->string('permit_key', 64)->nullable();
            $table->date('permit_expires_on')->nullable();
            $table->string('permit_path')->nullable();
            $table->string('authorization_path')->nullable();
            $table->string('accreditation_number', 120)->nullable();
            $table->date('accreditation_expires_on')->nullable();
            $table->boolean('is_example')->default(false);
            $table->timestampsTz();
            $table->index(['lgu_id', 'status', 'id']);
            $table->index(['user_id', 'id']);
            $table->foreign(['organization_id', 'lgu_id'])->references(['id', 'lgu_id'])->on('organizations')->restrictOnDelete();
        });
        DB::statement("ALTER TABLE enterprise_applications ADD CONSTRAINT enterprise_application_status CHECK (status IN ('pending','corrections_requested','verified','approved','rejected','suspended','cancelled'))");
        DB::statement("CREATE UNIQUE INDEX enterprise_active_permit_unique ON enterprise_applications (lgu_id, permit_key) WHERE organization_id IS NOT NULL AND status <> 'cancelled' AND permit_key IS NOT NULL");
    }

    public function down(): void
    {
        Schema::dropIfExists('enterprise_applications');
    }
};
