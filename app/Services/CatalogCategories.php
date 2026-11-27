<?php

namespace App\Services;

use App\Models\CatalogCategory;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CatalogCategories
{
    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function save(User $actor, array $data, ?CatalogCategory $category = null): CatalogCategory
    {
        return DB::transaction(function () use ($actor, $data, $category) {
            $created = $category === null;
            $category ? Gate::forUser($actor)->authorize('update', $category) : Gate::forUser($actor)->authorize('create', CatalogCategory::class);
            if ($category) {
                $category->update($data);
            } else {
                $category = CatalogCategory::query()->create($data);
            }
            $this->audit->record($actor, $created ? 'catalog.category_created' : 'catalog.category_updated', $category);

            return $category;
        });
    }
}
