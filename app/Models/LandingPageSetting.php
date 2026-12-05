<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * @property array<string, mixed> $content
 * @property string|null $logo_version
 * @property string|null $logo_png
 * @property string|null $footer_logo_version
 * @property string|null $footer_logo_png
 * @property string|null $header_image_version
 * @property string|null $header_image_png
 * @property string|null $social_image_version
 * @property string|null $social_image_jpeg
 * @property string|null $banner_version
 * @property string|null $banner_jpeg
 * @property list<array{id: string, image: string}>|null $hero_photos
 * @property-read string|null $hero_photo_ids
 */
class LandingPageSetting extends Model
{
    public const SINGLETON_ID = 1;

    /** Cache key for the display settings LandingPageDisplay serves on every public page. */
    public const DISPLAY_CACHE_KEY = 'landing-page:display:v2';

    public $incrementing = false;

    protected $hidden = ['logo_png', 'footer_logo_png', 'header_image_png', 'social_image_jpeg', 'banner_jpeg', 'hero_photos'];

    protected static function booted(): void
    {
        $forget = fn () => DB::afterCommit(fn () => Cache::forget(self::DISPLAY_CACHE_KEY));
        static::saved($forget);
        static::deleted($forget);
    }

    public function logoUrl(): ?string
    {
        return $this->logo_version === null ? null : route('display.logo', $this->logo_version, absolute: false);
    }

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['content' => 'array', 'hero_photos' => 'array'];
    }
}
