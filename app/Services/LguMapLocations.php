<?php

namespace App\Services;

use App\Models\Lgu;

class LguMapLocations
{
    /** @return array{name: string, province: string, boundary: array|null} */
    public static function forLgu(Lgu $lgu): array
    {
        $boundaries = json_decode((string) file_get_contents(database_path('data/geography/nir-lgu-boundaries.json')), true, flags: JSON_THROW_ON_ERROR);

        return [
            'name' => $lgu->name,
            'province' => $lgu->province->name,
            'boundary' => $boundaries[$lgu->psgc_code] ?? null,
        ];
    }
}
