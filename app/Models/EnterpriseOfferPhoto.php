<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Symfony\Component\HttpFoundation\Response;

class EnterpriseOfferPhoto extends Model
{
    public $timestamps = false;

    protected $fillable = ['jpeg'];

    protected $hidden = ['jpeg'];

    public function offer(): BelongsTo
    {
        return $this->belongsTo(EnterpriseOffer::class, 'enterprise_offer_id');
    }

    public function image(): Response
    {
        return response(base64_decode($this->jpeg, true), 200, ['Content-Type' => 'image/jpeg']);
    }
}
