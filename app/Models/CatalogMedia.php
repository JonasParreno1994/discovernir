<?php

namespace App\Models;

use Database\Factories\CatalogMediaFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CatalogMedia extends Model
{
    /** @use HasFactory<CatalogMediaFactory> */
    use HasFactory;

    protected $table = 'catalog_media';

    protected $fillable = ['listing_id', 'path', 'alt_text', 'credit', 'license', 'source_url', 'width', 'height', 'bytes', 'uploaded_by'];

    protected $hidden = ['path', 'uploaded_by'];

    /** @return BelongsTo<CatalogListing, $this> */
    public function listing(): BelongsTo
    {
        return $this->belongsTo(CatalogListing::class, 'listing_id');
    }
}
