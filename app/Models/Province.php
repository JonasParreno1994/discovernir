<?php

namespace App\Models;

use App\Concerns\RefreshesGeographyCache;
use Database\Factories\ProvinceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $psgc_code
 * @property string $name
 * @property int $region_id
 * @property-read Region $region
 */
class Province extends Model
{
    /** @use HasFactory<ProvinceFactory> */
    use HasFactory, RefreshesGeographyCache;

    protected $fillable = ['region_id', 'psgc_code', 'name', 'geography_import_id'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [];
    }

    /** @return BelongsTo<Region, $this> */
    public function region(): BelongsTo
    {
        return $this->belongsTo(Region::class);
    }

    /** @return HasMany<Lgu, $this> */
    public function lgus(): HasMany
    {
        return $this->hasMany(Lgu::class);
    }
}
