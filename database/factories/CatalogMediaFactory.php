<?php

namespace Database\Factories;

use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<CatalogMedia> */
class CatalogMediaFactory extends Factory
{
    /** @return array<string,mixed> */
    public function definition(): array
    {
        return ['listing_id' => CatalogListing::factory(), 'path' => 'synthetic/'.Str::uuid().'.jpg', 'alt_text' => 'Synthetic photo',
            'credit' => 'Synthetic test author', 'license' => 'owned', 'width' => 120, 'height' => 120, 'bytes' => 100];
    }
}
