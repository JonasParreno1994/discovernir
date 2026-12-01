<?php

namespace Database\Seeders;

use App\Models\CatalogCategory;
use Illuminate\Database\Seeder;

class CatalogCategorySeeder extends Seeder
{
    public function run(): void
    {
        // Generic reference vocabulary only; no destination, business or official record is invented.
        foreach (['attraction' => ['natural-attraction' => 'Natural Attraction', 'waterfall' => 'Waterfall', 'beach' => 'Beach', 'culture-and-heritage' => 'Culture And Heritage', 'leisure-and-recreation' => 'Leisure And Recreation'],
            'enterprise' => ['accommodation' => 'Accommodation', 'food-and-beverage' => 'Food And Beverage', 'tourism-services' => 'Tourism Services']] as $kind => $categories) {
            foreach ($categories as $slug => $name) {
                CatalogCategory::query()->firstOrCreate(['kind' => $kind, 'slug' => $slug], ['name' => $name, 'is_active' => true]);
            }
        }
    }
}
