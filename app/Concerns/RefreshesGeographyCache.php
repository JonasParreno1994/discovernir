<?php

namespace App\Concerns;

use App\Services\LguApplications;

/** Clears the cached province and LGU lists whenever a geography record changes. */
trait RefreshesGeographyCache
{
    protected static function bootRefreshesGeographyCache(): void
    {
        static::saved(fn () => LguApplications::forgetGeography());
        static::deleted(fn () => LguApplications::forgetGeography());
    }
}
