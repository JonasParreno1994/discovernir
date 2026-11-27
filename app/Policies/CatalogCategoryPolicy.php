<?php

namespace App\Policies;

use App\Models\CatalogCategory;
use App\Models\User;
use App\Services\OrganizationContext;

class CatalogCategoryPolicy
{
    public function __construct(private OrganizationContext $context) {}

    public function viewAny(User $user): bool
    {
        return $this->context->isPlatformAdmin();
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function update(User $user, CatalogCategory $category): bool
    {
        return $this->viewAny($user);
    }
}
