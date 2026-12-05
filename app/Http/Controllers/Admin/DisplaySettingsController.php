<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateLandingPageRequest;
use App\Services\LandingPageDisplay;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Inertia\Inertia;
use Inertia\Response;

class DisplaySettingsController extends Controller
{
    public function edit(LandingPageDisplay $display): Response
    {
        return Inertia::render('admin/display-settings', ['settings' => $display->settings(), 'heroPhotoLimit' => LandingPageDisplay::MAX_HERO_PHOTOS]);
    }

    public function update(UpdateLandingPageRequest $request, LandingPageDisplay $display): RedirectResponse
    {
        $logo = $request->file('logo');
        $footerLogo = $request->file('footer_logo');
        $headerImage = $request->file('header_image');
        $socialImage = $request->file('social_image');
        $banner = $request->file('banner');
        $heroPhotos = $request->file('hero_photos', []);
        $content = $request->safe()->except([
            'logo', 'remove_logo', 'footer_logo', 'remove_footer_logo', 'header_image', 'remove_header_image',
            'social_image', 'remove_social_image', 'banner', 'remove_banner', 'hero_photos', 'remove_hero_photos',
        ]);
        if (isset($content['show_header_site_name'])) {
            $content['show_header_site_name'] = $request->boolean('show_header_site_name');
        }

        $display->update(
            $request->user(),
            $content,
            $logo instanceof UploadedFile ? $logo : null,
            $request->boolean('remove_logo'),
            $banner instanceof UploadedFile ? $banner : null,
            $request->boolean('remove_banner'),
            is_array($heroPhotos) ? array_values($heroPhotos) : [],
            $request->boolean('remove_hero_photos'),
            headerImage: $headerImage instanceof UploadedFile ? $headerImage : null,
            removeHeaderImage: $request->boolean('remove_header_image'),
            footerLogo: $footerLogo instanceof UploadedFile ? $footerLogo : null,
            removeFooterLogo: $request->boolean('remove_footer_logo'),
            socialImage: $socialImage instanceof UploadedFile ? $socialImage : null,
            removeSocialImage: $request->boolean('remove_social_image'),
        );

        return to_route('display-settings.edit')->with('success', 'Landing page updated.');
    }
}
