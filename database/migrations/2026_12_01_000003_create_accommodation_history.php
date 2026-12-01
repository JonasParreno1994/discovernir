<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accommodation_history_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->foreignId('establishment_id')->constrained('organizations')->restrictOnDelete();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kind', 12);
            $table->string('status', 12)->default('submitted');
            $table->text('review_reason')->nullable();
            $table->timestampTz('reviewed_at')->nullable();
            $table->timestampsTz();
            $table->index(['establishment_id', 'kind', 'status']);
            $table->index('organization_id');
        });

        Schema::create('accommodation_history_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('batch_id')->constrained('accommodation_history_batches')->restrictOnDelete();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedInteger('occupied_room_nights')->nullable();
            $table->unsignedInteger('available_room_nights')->nullable();
            $table->string('room_type', 100)->nullable();
            $table->unsignedInteger('room_count')->nullable();
            $table->unsignedInteger('max_guests_per_room')->nullable();
            $table->date('report_available_on');
            $table->date('historical_verified_on')->nullable();
            $table->string('source_reference', 200);
            $table->index('batch_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('accommodation_history_records');
        Schema::dropIfExists('accommodation_history_batches');
    }
};
