<?php

namespace App\Policies;

use App\Models\DataSource;
use App\Models\User;
use App\Services\ArrivalAccess;

class DataSourcePolicy
{
    public function __construct(private ArrivalAccess $access) {}

    public function viewAny(User $user): bool
    {
        return $this->access->canEnter();
    }

    public function create(User $user): bool
    {
        return $this->access->canEnter();
    }

    public function view(User $user, DataSource $source): bool
    {
        return $this->access->canEnter() && $source->organization_id === $this->access->organization()->id;
    }
}
