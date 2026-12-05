<?php

namespace App\Models;

class MobileTouristSession extends MobileAccountSession
{
    public static function eligibleForPortal(User $user): bool
    {
        return $user->touristProfile()->exists();
    }
}
