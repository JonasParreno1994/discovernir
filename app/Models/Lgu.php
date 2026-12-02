<?php

namespace App\Models;

use App\Concerns\RefreshesGeographyCache;
use App\Enums\LguClassification;
use Database\Factories\LguFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $province_id
 * @property string $psgc_code
 * @property string $name
 * @property LguClassification $classification
 * @property bool $independent_admin_status
 * @property int|null $featured_attraction_id
 * @property-read Province $province
 */
class Lgu extends Model
{
    /** @use HasFactory<LguFactory> */
    use HasFactory, RefreshesGeographyCache;

    protected $fillable = ['province_id', 'psgc_code', 'name', 'classification', 'independent_admin_status', 'geography_import_id'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['classification' => LguClassification::class, 'independent_admin_status' => 'boolean'];
    }

    /** @return BelongsTo<Province, $this> */
    public function province(): BelongsTo
    {
        return $this->belongsTo(Province::class);
    }

    /** @return HasMany<Barangay, $this> */
    public function barangays(): HasMany
    {
        return $this->hasMany(Barangay::class);
    }

    /** @return HasMany<Organization, $this> */
    public function organizations(): HasMany
    {
        return $this->hasMany(Organization::class);
    }
}
