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

    /** @return BelongsTo<EnterpriseOffer, $this> */
    public function offer(): BelongsTo
    {
        return $this->belongsTo(EnterpriseOffer::class, 'enterprise_offer_id');
    }

    public function image(): Response
    {
        $image = base64_decode($this->jpeg, true);
        abort_unless($image !== false && $image !== '', 404);

        return response($image, 200, ['Content-Type' => 'image/jpeg']);
    }
}
