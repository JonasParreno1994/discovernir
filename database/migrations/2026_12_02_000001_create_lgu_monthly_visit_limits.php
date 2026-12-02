<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lgu_monthly_visit_limits', function (Blueprint $table) {
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->date('month');
            $table->unsignedInteger('visit_limit');
            $table->string('source_reference', 255);
            $table->primary(['organization_id', 'month']);
        });

        DB::statement('ALTER TABLE lgu_monthly_visit_limits ADD CHECK (visit_limit > 0 AND EXTRACT(DAY FROM month) = 1)');
    }

    public function down(): void
    {
        Schema::dropIfExists('lgu_monthly_visit_limits');
    }
};
