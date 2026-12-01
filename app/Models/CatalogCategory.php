<?php

namespace App\Models;

use App\Enums\CatalogKind;
use Database\Factories\CatalogCategoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** @property CatalogKind $kind */
class CatalogCategory extends Model
{
    /** @use HasFactory<CatalogCategoryFactory> */
    use HasFactory;

    protected $fillable = ['kind', 'name', 'slug', 'is_active'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['kind' => CatalogKind::class, 'is_active' => 'boolean'];
    }

    /** @return HasMany<CatalogRevision, $this> */
    public function revisions(): HasMany
    {
        return $this->hasMany(CatalogRevision::class, 'category_id');
    }

    /** @return HasMany<EnterpriseApplication, $this> */
    public function enterpriseApplications(): HasMany
    {
        return $this->hasMany(EnterpriseApplication::class, 'category_id');
    }
}
