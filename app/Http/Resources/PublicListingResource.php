<?php

namespace App\Http\Resources;

use App\Models\CatalogListing;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

/** @mixin CatalogListing */
class PublicListingResource extends JsonResource
{
    /** @return array<string,mixed> */
    public function toArray(Request $request): array
    {
        $revision = $this->publishedRevision;
        $data = Arr::only($revision->data, ['description', 'category', 'barangay_name', 'address', 'location_accuracy', 'operating_status', 'closure_reason',
            'accessibility', 'facilities', 'services', 'hours', 'rates', 'contact_email', 'contact_phone', 'website', 'source_name', 'source_url', 'source_date',
            'room_count', 'guest_capacity']);

        return ['id' => $this->id, 'slug' => $this->slug, 'kind' => $this->kind->value, 'title' => $revision->title,
            'lgu' => ['id' => $this->lgu_id, 'name' => $this->lgu->name, 'psgc_code' => $this->lgu->psgc_code],
            'latitude' => $revision->latitude, 'longitude' => $revision->longitude, ...$data,
            'verification' => ['status' => 'approved', 'version' => $revision->version, 'reviewed_at' => $revision->reviewed_at?->toIso8601String()],
            'photos' => $this->publishedMedia->map(fn ($photo) => ['url' => route('public.media.show', $photo), 'alt_text' => $photo->alt_text, 'credit' => $photo->credit,
                'license' => $photo->license, 'source_url' => $photo->source_url, 'width' => $photo->width, 'height' => $photo->height])];
    }
}
