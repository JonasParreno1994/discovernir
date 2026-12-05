<?php

namespace App\Http\Controllers;

use App\Models\LandingPageSetting;
use Illuminate\Http\Response;

class LandingPageLogoController extends Controller
{
    public function __invoke(string $version): Response
    {
        $encoded = LandingPageSetting::query()->whereKey(LandingPageSetting::SINGLETON_ID)->where('logo_version', $version)->value('logo_png');

        return $this->image($encoded, 'image/png');
    }

    public function banner(string $version): Response
    {
        $encoded = LandingPageSetting::query()->whereKey(LandingPageSetting::SINGLETON_ID)->where('banner_version', $version)->value('banner_jpeg');

        return $this->image($encoded ?? $this->slideImage($version), 'image/jpeg');
    }

    public function footerLogo(string $version): Response
    {
        $encoded = LandingPageSetting::query()->whereKey(LandingPageSetting::SINGLETON_ID)->where('footer_logo_version', $version)->value('footer_logo_png');

        return $this->image($encoded, 'image/png');
    }

    public function headerImage(string $version): Response
    {
        $encoded = LandingPageSetting::query()->whereKey(LandingPageSetting::SINGLETON_ID)->where('header_image_version', $version)->value('header_image_png');

        return $this->image($encoded, 'image/png');
    }

    public function slide(string $version): Response
    {
        return $this->image($this->slideImage($version), 'image/jpeg');
    }

    public function socialImage(string $version): Response
    {
        $encoded = LandingPageSetting::query()->whereKey(LandingPageSetting::SINGLETON_ID)->where('social_image_version', $version)->value('social_image_jpeg');

        return $this->image($encoded, 'image/jpeg');
    }

    private function slideImage(string $version): mixed
    {
        return LandingPageSetting::query()->whereKey(LandingPageSetting::SINGLETON_ID)
            ->selectRaw("(select photo->>'image' from jsonb_array_elements(hero_photos::jsonb) as slides(photo) where photo->>'id' = ? limit 1) as slide_image", [$version])
            ->value('slide_image');
    }

    private function image(mixed $encoded, string $contentType): Response
    {
        $image = is_string($encoded) ? base64_decode($encoded, true) : false;
        abort_unless($image !== false && $image !== '', 404);

        return response($image, headers: [
            'Content-Type' => $contentType,
            'Cache-Control' => 'public, max-age=86400, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
