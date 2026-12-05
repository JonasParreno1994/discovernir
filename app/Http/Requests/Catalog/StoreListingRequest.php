<?php

namespace App\Http\Requests\Catalog;

use App\Concerns\CatalogValidationRules;
use App\Concerns\ResolvesCatalogListing;
use App\Enums\CatalogKind;
use App\Models\CatalogListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

class StoreListingRequest extends FormRequest
{
    use CatalogValidationRules, ResolvesCatalogListing;

    public function authorize(): bool
    {
        $kind = CatalogKind::tryFrom((string) $this->route('kind'));

        $gate = Gate::forUser($this->user());

        return $kind !== null && $gate->allows('create', [CatalogListing::class, $kind])
            && (! $this->boolean('publish_now') || ($kind === CatalogKind::Attraction && $gate->allows('publishAttractions', CatalogListing::class)));
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        $kind = CatalogKind::from((string) $this->route('kind'));
        $publish = $this->boolean('publish_now');

        return [...$this->listingRules($kind), ...($kind === CatalogKind::Attraction ? [
            'photos' => ['sometimes', 'array', 'list', 'max:10'],
            'photos.*' => ['required', 'array:photo,alt_text,credit,license,source_url,rights_confirmed'],
            ...Arr::prependKeysWith(StoreMediaRequest::photoRules($kind, 'photos.*.'), 'photos.*.'),
            'publish_now' => ['sometimes', 'boolean'],
            'publication_consent' => $publish ? ['required', 'accepted'] : ['prohibited'],
            'feature_on_landing' => $publish ? ['sometimes', 'boolean'] : ['prohibited'],
        ] : ['photos' => ['prohibited'], 'publish_now' => ['prohibited'], 'publication_consent' => ['prohibited'], 'feature_on_landing' => ['prohibited']])];
    }

    protected function prepareForValidation(): void
    {
        if ($this->route('kind') === CatalogKind::Attraction->value && ! $this->isJson() && $this->has('photos')) {
            // Multipart form data omits empty arrays.
            $this->mergeIfMissing(['facilities' => [], 'services' => [], 'hours' => [], 'rates' => []]);
        }
    }

    /** @return array<callable> */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $bytes = 0;
            // Each entry is ['photo' => UploadedFile]; file() documents a flat list.
            $photos = $validator->getData()['photos'] ?? [];
            foreach (is_array($photos) ? $photos : [] as $entry) {
                $photo = is_array($entry) ? ($entry['photo'] ?? null) : null;
                if ($photo instanceof UploadedFile) {
                    $bytes += (int) $photo->getSize();
                }
            }
            if ($bytes > 7 * 1024 * 1024) {
                $validator->errors()->add('photos', 'Choose up to 7 MB of photos for this upload. You can add more photos after saving.');
            }
        }];
    }
}
