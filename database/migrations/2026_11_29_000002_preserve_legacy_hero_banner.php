<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Preserve photos from the transitional gallery schema, if it was applied.
        if (! Schema::hasColumn('landing_page_settings', 'banner_version')) {
            Schema::table('landing_page_settings', function (Blueprint $table) {
                $table->uuid('banner_version')->nullable();
                $table->text('banner_jpeg')->nullable();
            });
            if (Schema::hasTable('landing_page_hero_photos')) {
                $photos = DB::table('landing_page_hero_photos')->orderBy('position')->get();
                if ($photos->isNotEmpty()) {
                    DB::table('landing_page_settings')->where('id', 1)->update([
                        'hero_photos' => json_encode($photos->map(fn ($photo) => ['id' => $photo->id, 'image' => $photo->jpeg])->all(), JSON_THROW_ON_ERROR),
                    ]);
                }
            }
        }
    }

    public function down(): void {}
};
