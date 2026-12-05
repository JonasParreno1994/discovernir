<?php

namespace App\Services;

use App\Models\LandingPageSetting;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LandingPageDisplay
{
    public const MAX_HERO_PHOTOS = 8;

    /** @var array{content: array<string, mixed>, logo_version: string|null, header_image_version: string|null, footer_logo_version: string|null, social_image_version: string|null, banner_version: string|null, hero_photo_ids: list<string>}|null */
    private ?array $stored = null;

    public function __construct(private Audit $audit) {}

    public function logoUrl(): ?string
    {
        $version = $this->stored()['logo_version'];

        return $version === null ? null : route('display.logo', $version, absolute: false);
    }

    /** @return array{content: array<string, mixed>, logo_url: string|null, footer_logo_url: string|null, header_image_url: string|null, social_image_url: string|null, banner_url: string|null, hero_urls: list<string>, hero_gallery: list<array{id: string, url: string}>} */
    public function settings(): array
    {
        $stored = $this->stored();
        $gallery = array_map(fn (string $id) => ['id' => $id, 'url' => route('display.slide', $id, absolute: false)], $stored['hero_photo_ids']);
        $banner = $stored['banner_version'] === null ? null : route('display.banner', $stored['banner_version'], absolute: false);
        if ($gallery === [] && $banner !== null) {
            $gallery = [['id' => $stored['banner_version'], 'url' => $banner]];
        }

        return [
            'hero_urls' => array_column($gallery, 'url'),
            'hero_gallery' => $gallery,
            'content' => array_replace(config('landing-page'), $stored['content']),
            'logo_url' => $this->logoUrl(),
            'footer_logo_url' => $stored['footer_logo_version'] === null ? null : route('display.footer-logo', $stored['footer_logo_version'], absolute: false),
            'header_image_url' => $stored['header_image_version'] === null ? null : route('display.header-image', $stored['header_image_version'], absolute: false),
            'social_image_url' => $stored['social_image_version'] === null ? null : route('display.social-image', $stored['social_image_version'], absolute: false),
            'banner_url' => $banner,
        ];
    }

    /**
     * The saved display settings without image data. Every public page and signed-in
     * request reads them, so they are cached; saving the settings row clears the cache.
     *
     * @return array{content: array<string, mixed>, logo_version: string|null, header_image_version: string|null, footer_logo_version: string|null, social_image_version: string|null, banner_version: string|null, hero_photo_ids: list<string>}
     */
    private function stored(): array
    {
        return $this->stored ??= Cache::remember(LandingPageSetting::DISPLAY_CACHE_KEY, now()->addMinutes(10), function (): array {
            $setting = LandingPageSetting::query()->select(['content', 'logo_version', 'header_image_version', 'footer_logo_version', 'social_image_version', 'banner_version'])
                ->selectRaw("(select jsonb_agg(photo->>'id' order by position) from jsonb_array_elements(hero_photos::jsonb) with ordinality as slides(photo, position)) as hero_photo_ids")
                ->findOrFail(LandingPageSetting::SINGLETON_ID);
            /** @var list<string> $ids */
            $ids = json_decode($setting->hero_photo_ids ?? '[]', true, flags: JSON_THROW_ON_ERROR);

            return [
                'content' => $setting->content,
                'logo_version' => $setting->logo_version,
                'header_image_version' => $setting->header_image_version,
                'footer_logo_version' => $setting->footer_logo_version,
                'social_image_version' => $setting->social_image_version,
                'banner_version' => $setting->banner_version,
                'hero_photo_ids' => $ids,
            ];
        });
    }

    /**
     * @param  array<string, mixed>  $content
     * @param  list<UploadedFile>  $heroPhotos
     */
    public function update(
        User $actor,
        array $content,
        ?UploadedFile $logo,
        bool $removeLogo,
        ?UploadedFile $banner,
        bool $removeBanner,
        array $heroPhotos = [],
        bool $removeHeroPhotos = false,
        ?UploadedFile $headerImage = null,
        bool $removeHeaderImage = false,
        ?UploadedFile $footerLogo = null,
        bool $removeFooterLogo = false,
        ?UploadedFile $socialImage = null,
        bool $removeSocialImage = false,
    ): void {
        $encodedFooterLogo = $footerLogo ? PageImage::encode($footerLogo, 'footer_logo') : null;
        $encodedLogo = $logo ? PageImage::encode($logo, 'logo') : null;
        $encodedHeaderImage = $headerImage ? PageImage::encode($headerImage, 'header_image') : null;
        $encodedBanner = $banner ? PageImage::encode($banner, 'banner') : null;
        $encodedSocialImage = $socialImage ? PageImage::encode($socialImage, 'social_image') : null;

        $encodedPhotos = array_map(fn ($photo) => ['id' => (string) Str::uuid(), 'image' => PageImage::encode($photo, 'hero_photos')], $heroPhotos);

        DB::transaction(function () use ($actor, $content, $encodedLogo, $removeLogo, $encodedBanner, $removeBanner, $encodedPhotos, $removeHeroPhotos, $encodedHeaderImage, $removeHeaderImage, $encodedFooterLogo, $removeFooterLogo, $encodedSocialImage, $removeSocialImage) {
            $setting = LandingPageSetting::query()->lockForUpdate()->findOrFail(LandingPageSetting::SINGLETON_ID);
            $setting->content = array_replace($setting->content, $content);
            if ($encodedPhotos || $removeHeroPhotos) {
                $setting->hero_photos = $encodedPhotos;
                $setting->banner_jpeg = null;
                $setting->banner_version = null;
            }
            if ($encodedLogo !== null || $removeLogo) {
                $setting->logo_png = $encodedLogo;
                $setting->logo_version = $encodedLogo === null ? null : (string) Str::uuid();
            }
            if ($encodedFooterLogo !== null || $removeFooterLogo) {
                $setting->footer_logo_png = $encodedFooterLogo;
                $setting->footer_logo_version = $encodedFooterLogo === null ? null : (string) Str::uuid();
            }
            if ($encodedHeaderImage !== null || $removeHeaderImage) {
                $setting->header_image_png = $encodedHeaderImage;
                $setting->header_image_version = $encodedHeaderImage === null ? null : (string) Str::uuid();
            }
            if ($encodedBanner !== null || $removeBanner) {
                $setting->banner_jpeg = $encodedBanner;
                $setting->banner_version = $encodedBanner === null ? null : (string) Str::uuid();
            }
            if ($encodedSocialImage !== null || $removeSocialImage) {
                $setting->social_image_jpeg = $encodedSocialImage;
                $setting->social_image_version = $encodedSocialImage === null ? null : (string) Str::uuid();
            }
            $setting->save();
            $this->audit->record($actor, 'display.landing_page_updated', $setting, metadata: [
                'logo_changed' => $setting->wasChanged('logo_version'),
                'footer_logo_changed' => $setting->wasChanged('footer_logo_version'),
                'header_image_changed' => $setting->wasChanged('header_image_version'),
                'banner_changed' => $setting->wasChanged('banner_version'),
                'social_image_changed' => $setting->wasChanged('social_image_version'),
                'gallery_changed' => $setting->wasChanged('hero_photos'),
            ]);
        });
    }

    public function addHeroPhoto(User $actor, UploadedFile $file): void
    {
        $photo = ['id' => (string) Str::uuid(), 'image' => PageImage::encode($file, 'photo')];
        DB::transaction(function () use ($actor, $photo) {
            $setting = $this->lockGallery();
            $photos = $this->galleryPhotos($setting);
            if (count($photos) >= self::MAX_HERO_PHOTOS) {
                throw ValidationException::withMessages(['photo' => 'The hero gallery can contain up to '.self::MAX_HERO_PHOTOS.' photos.']);
            }
            $this->saveGallery($setting, [...$photos, $photo]);
            $this->audit->record($actor, 'display.hero_photo_added', $setting, metadata: ['photo_id' => $photo['id']]);
        });
    }

    /** @param list<string> $ids */
    public function reorderHeroPhotos(User $actor, array $ids): void
    {
        DB::transaction(function () use ($actor, $ids) {
            $setting = $this->lockGallery();
            $photos = array_column($this->galleryPhotos($setting), null, 'id');
            if (count($photos) !== count($ids) || array_diff(array_keys($photos), $ids) !== []) {
                throw ValidationException::withMessages(['ids' => 'The gallery has changed. Reload the page and try again.']);
            }
            $this->saveGallery($setting, array_map(fn (string $id) => $photos[$id], $ids));
            $this->audit->record($actor, 'display.hero_gallery_reordered', $setting, metadata: ['photo_ids' => $ids]);
        });
    }

    public function removeHeroPhoto(User $actor, string $id): void
    {
        DB::transaction(function () use ($actor, $id) {
            $setting = $this->lockGallery();
            $photos = array_column($this->galleryPhotos($setting), null, 'id');
            abort_unless(isset($photos[$id]), 404);
            unset($photos[$id]);
            $this->saveGallery($setting, array_values($photos));
            $this->audit->record($actor, 'display.hero_photo_removed', $setting, metadata: ['photo_id' => $id]);
        });
    }

    private function lockGallery(): LandingPageSetting
    {
        return LandingPageSetting::query()->lockForUpdate()->findOrFail(LandingPageSetting::SINGLETON_ID);
    }

    /** @return list<array{id: string, image: string}> */
    private function galleryPhotos(LandingPageSetting $setting): array
    {
        return $setting->hero_photos ?: ($setting->banner_version && $setting->banner_jpeg
            ? [['id' => $setting->banner_version, 'image' => $setting->banner_jpeg]]
            : []);
    }

    /** @param list<array{id: string, image: string}> $photos */
    private function saveGallery(LandingPageSetting $setting, array $photos): void
    {
        $setting->hero_photos = $photos;
        $setting->banner_jpeg = null;
        $setting->banner_version = null;
        $setting->save();
    }
}
