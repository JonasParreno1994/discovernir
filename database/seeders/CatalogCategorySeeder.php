<?php

namespace Database\Seeders;

use App\Models\CatalogCategory;
use Illuminate\Database\Seeder;

class CatalogCategorySeeder extends Seeder
{
    public function run(): void
    {
        // Generic reference vocabulary only; no destination, business or official record is invented.
        foreach (['attraction' => ['natural-attraction' => 'Natural attraction', 'waterfall' => 'Waterfall', 'beach' => 'Beach', 'culture-and-heritage' => 'Culture and heritage', 'leisure-and-recreation' => 'Leisure and recreation'],
            'enterprise' => ['accommodation' => 'Accommodation', 'food-and-beverage' => 'Food and beverage', 'tourism-services' => 'Tourism services']] as $kind => $categories) {
            foreach ($categories as $slug => $name) {
                CatalogCategory::query()->firstOrCreate(['kind' => $kind, 'slug' => $slug], ['name' => $name, 'is_active' => true]);
            }
        }
    }
}
