<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lgu_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lgu_id')->constrained()->restrictOnDelete();
            $table->string('submission_email');
            $table->string('designation', 120);
            $table->string('office_phone', 50);
            $table->text('statement');
            $table->string('status', 20)->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('reviewed_at')->nullable();
            $table->text('review_reason')->nullable();
            $table->foreignId('organization_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('membership_id')->nullable()->constrained('organization_memberships')->nullOnDelete();
            $table->timestampsTz();
            $table->index(['lgu_id', 'status', 'id']);
            $table->index(['user_id', 'id']);
            $table->index(['status', 'id']);
            $table->index('reviewed_by');
            $table->index('organization_id');
            $table->index('membership_id');
        });
        DB::statement("CREATE UNIQUE INDEX lgu_applications_one_pending_per_user ON lgu_applications (user_id) WHERE status = 'pending'");
        DB::statement("ALTER TABLE lgu_applications ADD CONSTRAINT lgu_application_review_state CHECK ((status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL AND review_reason IS NULL AND organization_id IS NULL AND membership_id IS NULL) OR (status IN ('approved','rejected') AND reviewed_at IS NOT NULL AND review_reason IS NOT NULL AND length(trim(review_reason)) > 0 AND (status <> 'rejected' OR (organization_id IS NULL AND membership_id IS NULL))))");
    }

    public function down(): void
    {
        Schema::dropIfExists('lgu_applications');
    }
};
