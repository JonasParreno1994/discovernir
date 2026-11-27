<?php

namespace App\Policies;

use App\Models\CatalogMedia;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class CatalogMediaPolicy
{
    public function view(User $user, CatalogMedia $media): bool
    {
        $listing = $media->listing;
        if (Gate::forUser($user)->allows('view', $listing)) {
            return true;
        }
        if (! Gate::forUser($user)->allows('viewReview', $listing)) {
            return false;
        }
        $revision = $listing->latestRevision?->status->value === 'submitted' ? $listing->latestRevision : $listing->publishedRevision;

        return in_array($media->id, $revision?->data['media_ids'] ?? [], true);
    }

    public function delete(User $user, CatalogMedia $media): bool
    {
        return Gate::forUser($user)->allows('update', $media->listing);
    }
}
