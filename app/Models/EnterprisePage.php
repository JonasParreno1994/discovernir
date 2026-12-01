<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EnterprisePage extends Model
{
    protected $fillable = ['organization_id', 'content', 'version'];

    protected function casts(): array
    {
        return ['content' => 'array', 'version' => 'integer'];
    }
}
