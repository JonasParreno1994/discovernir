<?php

namespace App\Concerns;

use App\Models\CatalogListing;

trait ResolvesCatalogListing
{
    protected function routedListing(): ?CatalogListing
    {
        $listing = $this->route('listing');

        return $listing instanceof CatalogListing ? $listing : null;
    }
}
