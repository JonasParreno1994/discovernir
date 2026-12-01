<?php

namespace App\Services;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class CatalogCategories
{
    public function __construct(private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function save(User $actor, array $data, ?CatalogCategory $category = null): CatalogCategory
    {
        return DB::transaction(function () use ($actor, $data, $category) {
            $created = $category === null;
            if ($category) {
                $category = CatalogCategory::query()->lockForUpdate()->findOrFail($category->id);
                Gate::forUser($actor)->authorize('update', $category);
                $category->update($data);
            } else {
                Gate::forUser($actor)->authorize('create', [CatalogCategory::class, CatalogKind::from($data['kind'])]);
                try {
                    $category = CatalogCategory::query()->create($data);
                } catch (UniqueConstraintViolationException) {
                    throw ValidationException::withMessages(['slug' => 'This identifier is already in use in this catalog.']);
                }
            }
            $this->audit->record($actor, $created ? 'catalog.category_created' : 'catalog.category_updated', $category);

            return $category;
        });
    }

    public function delete(User $actor, CatalogCategory $category): void
    {
        Gate::forUser($actor)->authorize('delete', $category);

        DB::transaction(function () use ($actor, $category) {
            $category = CatalogCategory::query()->lockForUpdate()->findOrFail($category->id);
            if ($category->revisions()->exists() || $category->enterpriseApplications()->exists()) {
                throw ValidationException::withMessages(['category' => 'A listing or enterprise application uses this category. Deactivate it in Edit.']);
            }

            $category->delete();
            $this->audit->record($actor, 'catalog.category_deleted', $category);
        });
    }
}
