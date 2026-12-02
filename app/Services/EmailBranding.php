<?php

namespace App\Services;

use App\Models\LandingPageSetting;
use Symfony\Component\Mime\Email;

/**
 * Site name, tagline and logo shown in emails. Values follow the landing page
 * display settings, so emails match the public site.
 */
class EmailBranding
{
    /** Content ID the email header uses to reference the embedded logo. */
    public const LOGO_CID = 'discover-nir-logo.png';

    private const LOGO_HEIGHT = 48;

    /** @var array{name: string, region: string, tagline: string, logo: string, custom: bool}|null */
    private ?array $brand = null;

    public function name(): string
    {
        return $this->brand()['name'];
    }

    public function region(): string
    {
        return $this->brand()['region'];
    }

    public function tagline(): string
    {
        return $this->brand()['tagline'];
    }

    /** True when an administrator uploaded a site logo; false for the default compass mark. */
    public function hasCustomLogo(): bool
    {
        return $this->brand()['custom'];
    }

    /** @return array{0: int, 1: int} Logo width and height in CSS pixels. */
    public function logoSize(): array
    {
        $size = @getimagesizefromstring($this->brand()['logo']);
        if (! $size || $size[1] === 0) {
            return [self::LOGO_HEIGHT, self::LOGO_HEIGHT];
        }

        return [min(180, (int) round($size[0] * self::LOGO_HEIGHT / $size[1])), self::LOGO_HEIGHT];
    }

    /** Embeds the logo in emails whose HTML references it, so it shows without loading remote images. */
    public function embedLogo(Email $email): void
    {
        if (str_contains((string) $email->getHtmlBody(), 'cid:'.self::LOGO_CID)) {
            $email->embed($this->brand()['logo'], self::LOGO_CID, 'image/png');
        }
    }

    /** @return array{name: string, region: string, tagline: string, logo: string, custom: bool} */
    private function brand(): array
    {
        if ($this->brand !== null) {
            return $this->brand;
        }

        $setting = rescue(fn () => LandingPageSetting::query()
            ->find(LandingPageSetting::SINGLETON_ID, ['content', 'logo_png']), report: false);
        $content = array_replace((array) config('landing-page'), $setting->content ?? []);
        $logo = is_string($setting?->logo_png) ? base64_decode($setting->logo_png, true) : false;

        return $this->brand = [
            'name' => (string) (($content['site_name'] ?? null) ?: config('app.name')),
            'region' => (string) (($content['region_title'] ?? null) ?: 'Negros Island Region'),
            'tagline' => (string) (($content['footer_text'] ?? null) ?: 'Connecting tourism across the Negros Island Region.'),
            'logo' => $logo ?: (string) file_get_contents(resource_path('images/email/brand-mark.png')),
            'custom' => (bool) $logo,
        ];
    }
}
