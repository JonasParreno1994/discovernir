<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EnterprisePagePhoto extends Model
{
    protected $fillable = ['organization_id', 'reference', 'alt_text', 'is_cover', 'jpeg'];

    protected $hidden = ['jpeg'];
}
