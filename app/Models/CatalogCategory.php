<?php

namespace App\Models;

use App\Enums\CatalogKind;
use Database\Factories\CatalogCategoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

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
}
