<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\LandingPageDisplay;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class HeroGalleryController extends Controller
{
    public function store(Request $request, LandingPageDisplay $display): RedirectResponse
    {
        $request->validate([
            'photo' => ['required', File::image()->max(4096)->dimensions(Rule::dimensions()->maxWidth(2400)->maxHeight(1600)), 'mimes:jpg,jpeg,png,webp'],
        ]);
        $photo = $request->file('photo');
        abort_unless($photo instanceof UploadedFile, 422);
        $display->addHeroPhoto($request->user(), $photo);

        return to_route('display-settings.edit')->with('success', 'Hero photo added.');
    }

    public function reorder(Request $request, LandingPageDisplay $display): RedirectResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'list', 'max:'.LandingPageDisplay::MAX_HERO_PHOTOS],
            'ids.*' => ['required', 'uuid', 'distinct'],
        ]);
        $display->reorderHeroPhotos($request->user(), $data['ids']);

        return to_route('display-settings.edit')->with('success', 'Gallery order updated.');
    }

    public function destroy(Request $request, string $photo, LandingPageDisplay $display): RedirectResponse
    {
        $display->removeHeroPhoto($request->user(), $photo);

        return to_route('display-settings.edit')->with('success', 'Hero photo removed.');
    }
}
