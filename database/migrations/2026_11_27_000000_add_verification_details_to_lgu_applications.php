<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lgu_applications', function (Blueprint $table) {
            $table->string('zip_code', 4)->nullable();
            $table->string('personnel_name')->nullable();
            $table->string('verification_id_path')->nullable();
            $table->string('designation', 120)->nullable()->change();
            $table->string('office_phone', 50)->nullable()->change();
            $table->text('statement')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('lgu_applications', function (Blueprint $table) {
            $table->dropColumn(['zip_code', 'personnel_name', 'verification_id_path']);
        });
    }
};
