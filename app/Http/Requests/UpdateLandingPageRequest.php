<?php

namespace App\Http\Requests;

use App\Services\LandingPageDisplay;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class UpdateLandingPageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('manage-display-settings');
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [
            'site_name' => ['required', 'string', 'max:60'],
            'show_header_site_name' => ['sometimes', 'boolean'],
            'header_logo_size' => ['sometimes', Rule::in(['standard', 'large', 'extra-large'])],
            'browser_title' => ['required', 'string', 'max:80'],
            'hero_title' => ['required', 'string', 'max:100'],
            'hero_description' => ['required', 'string', 'max:400'],
            'registration_button' => ['required', 'string', 'max:55'],
            'sign_in_button' => ['required', 'string', 'max:30'],
            'region_title' => ['required', 'string', 'max:80'],
            'history_title' => ['sometimes', 'required', 'string', 'max:100'],
            'history_body' => ['sometimes', 'nullable', 'string', 'max:12000'],
            'registration_title' => ['required', 'string', 'max:100'],
            'registration_steps' => ['required', 'array', 'list', 'size:3'],
            'registration_steps.*' => ['required', 'array:title,description'],
            'registration_steps.*.title' => ['required', 'string', 'max:55'],
            'registration_steps.*.description' => ['required', 'string', 'max:240'],
            'footer_text' => ['present', 'nullable', 'string', 'max:200'],
            'footer_name' => ['sometimes', 'nullable', 'string', 'max:60'],
            'footer_labels' => ['sometimes', 'array:'.implode(',', array_keys(config('landing-page.footer_labels'))), 'size:'.count(config('landing-page.footer_labels'))],
            'footer_labels.*' => ['required_with:footer_labels', 'string', 'max:60'],
            'logo' => ['nullable', Rule::prohibitedIf(fn () => $this->boolean('remove_logo')), File::image()->max(2048)
                ->dimensions(Rule::dimensions()->maxWidth(2048)->maxHeight(1024)), 'mimes:png,jpg,jpeg,webp'],
            'footer_logo' => ['nullable', Rule::prohibitedIf(fn () => $this->boolean('remove_footer_logo')), File::image()->max(2048)
                ->dimensions(Rule::dimensions()->maxWidth(2048)->maxHeight(1024)), 'mimes:png,jpg,jpeg,webp'],
            'remove_footer_logo' => ['sometimes', 'boolean'],
            'remove_logo' => ['sometimes', 'boolean'],
            'header_image' => ['nullable', Rule::prohibitedIf(fn () => $this->boolean('remove_header_image')), File::image()->max(2048)
                ->dimensions(Rule::dimensions()->maxWidth(2048)->maxHeight(1024)->minRatio(1.01)), 'mimes:png,jpg,jpeg,webp'],
            'remove_header_image' => ['sometimes', 'boolean'],
            'social_image' => ['nullable', Rule::prohibitedIf(fn () => $this->boolean('remove_social_image')), File::image()->max(4096)
                ->dimensions(Rule::dimensions()->minWidth(600)->minHeight(315)->maxWidth(2400)->maxHeight(1600)->minRatio(1.01)), 'mimes:png,jpg,jpeg,webp'],
            'remove_social_image' => ['sometimes', 'boolean'],
            'banner' => ['nullable', Rule::prohibitedIf(fn () => $this->boolean('remove_banner')), File::image()->max(4096)
                ->dimensions(Rule::dimensions()->maxWidth(2400)->maxHeight(1600)), 'mimes:jpg,jpeg,png,webp'],
            'hero_photos' => ['sometimes', 'array', 'list', 'max:'.LandingPageDisplay::MAX_HERO_PHOTOS, Rule::prohibitedIf(fn () => $this->boolean('remove_hero_photos'))],
            'hero_photos.*' => ['required', File::image()->max(4096)->dimensions(Rule::dimensions()->maxWidth(2400)->maxHeight(1600)), 'mimes:jpg,jpeg,png,webp'],
            'remove_hero_photos' => ['sometimes', 'boolean'],
            'remove_banner' => ['sometimes', 'boolean'],
        ];
    }
}
