<?php

namespace App\Broadcasting;

use App\Enums\AccountStatus;
use App\Models\User;

/** Live reservation updates for one tourist, joinable only by that tourist's active account. */
class TouristReservationsChannel
{
    public function join(User $user, string $touristProfile): bool
    {
        return ctype_digit($touristProfile)
            && $user->status === AccountStatus::Active
            && $user->touristProfile()->whereKey((int) $touristProfile)->exists();
    }
}
