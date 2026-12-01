<?php

namespace App\Policies;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use App\Models\User;
use App\Services\OrganizationContext;

class CatalogCategoryPolicy
{
    public function __construct(private OrganizationContext $context) {}

    public function viewAny(User $user, ?CatalogKind $kind = null): bool
    {
        return $this->context->isPlatformAdmin()
            || ($kind !== null && $this->context->isNirTourismAdmin());
    }

    public function create(User $user, CatalogKind $kind): bool
    {
        return $this->viewAny($user, $kind);
    }

    public function update(User $user, CatalogCategory $category): bool
    {
        return $this->viewAny($user, $category->kind);
    }

    public function delete(User $user, CatalogCategory $category): bool
    {
        return $this->update($user, $category);
    }
}
