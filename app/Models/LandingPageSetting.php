<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property array<string, mixed> $content
 * @property string|null $logo_version
 * @property string|null $logo_png
 * @property string|null $footer_logo_version
 * @property string|null $footer_logo_png
 * @property string|null $header_image_version
 * @property string|null $header_image_png
 * @property string|null $banner_version
 * @property string|null $banner_jpeg
 * @property list<array{id: string, image: string}>|null $hero_photos
 * @property-read string|null $hero_photo_ids
 */
class LandingPageSetting extends Model
{
    public const SINGLETON_ID = 1;

    public $incrementing = false;

    protected $hidden = ['logo_png', 'footer_logo_png', 'header_image_png', 'banner_jpeg', 'hero_photos'];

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
