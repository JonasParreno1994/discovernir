<?php

namespace App\Services;

use App\Models\Lgu;
use Illuminate\Support\Facades\Cache;

class LguMapLocations
{
    /** @return array{name: string, province: string, boundary: array<array-key, mixed>|null} */
    public static function forLgu(Lgu $lgu): array
    {
        return [
            'name' => $lgu->name,
            'province' => $lgu->province->name,
            'boundary' => self::boundary($lgu->psgc_code),
        ];
    }

    /**
     * One LGU outline from the bundled boundary file. Parsing the whole file is slow, so each
     * outline is cached; the key includes the file's modification time, so a new file is used
     * as soon as it is deployed.
     *
     * @return array<array-key, mixed>|null
     */
    private static function boundary(string $psgcCode): ?array
    {
        $path = database_path('data/geography/nir-lgu-boundaries.json');
        /** @var array{boundary: array<array-key, mixed>|null} $cached */
        $cached = Cache::remember('nir:lgu-boundary:'.filemtime($path).':'.$psgcCode, now()->addDay(), function () use ($path, $psgcCode): array {
            $boundaries = json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);

            return ['boundary' => $boundaries[$psgcCode] ?? null];
        });

        return $cached['boundary'];
    }
}
