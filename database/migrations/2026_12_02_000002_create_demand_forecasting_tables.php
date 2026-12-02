<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('monthly_weather_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lgu_id')->constrained()->restrictOnDelete();
            $table->foreignId('imported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kind', 12);
            $table->string('source', 100);
            $table->string('reference', 255);
            $table->date('month');
            $table->timestampTz('issued_at');
            $table->timestampTz('available_at');
            $table->timestampTz('revision_at')->nullable();
            $table->decimal('rainfall_mm', 9, 3);
            $table->decimal('mean_temperature_c', 6, 3);
            $table->string('fingerprint', 64)->unique();
            $table->string('content_hash', 64);
            $table->timestampTz('created_at');
            $table->index(['lgu_id', 'kind', 'month']);
        });

        Schema::create('demand_forecast_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->restrictOnDelete();
            $table->foreignId('lgu_id')->constrained()->restrictOnDelete();
            $table->string('metric', 60);
            $table->date('target_month');
            $table->timestampTz('cutoff_at');
            $table->string('model_version', 60);
            $table->string('dataset_version', 64);
            $table->string('status', 40);
            $table->jsonb('result');
            $table->timestampTz('created_at');
            $table->timestampTz('updated_at', 6);
            $table->unique(['organization_id', 'metric', 'target_month', 'model_version', 'dataset_version'], 'demand_forecast_run_version');
            $table->index(['organization_id', 'metric', 'target_month', 'id'], 'demand_forecast_latest_run');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('demand_forecast_runs');
        Schema::dropIfExists('monthly_weather_records');
    }
};
