<?php

namespace App\Policies;

use App\Models\CatalogRevision;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class CatalogRevisionPolicy
{
    public function view(User $user, CatalogRevision $revision): bool
    {
        return Gate::forUser($user)->allows('view', $revision->listing);
    }
}
