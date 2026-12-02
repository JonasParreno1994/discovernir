<?php

namespace App\Models;

use App\Concerns\RefreshesGeographyCache;
use Database\Factories\RegionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $psgc_code
 * @property string $name
 */
class Region extends Model
{
    /** @use HasFactory<RegionFactory> */
    use HasFactory, RefreshesGeographyCache;

    protected $fillable = ['psgc_code', 'name', 'geography_import_id'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [];
    }

    /** @return HasMany<Province, $this> */
    public function provinces(): HasMany
    {
        return $this->hasMany(Province::class);
    }
}
