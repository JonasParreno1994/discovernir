<?php

namespace App\Models;

use Database\Factories\ReportingGrantFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReportingGrant extends Model
{
    /** @use HasFactory<ReportingGrantFactory> */
    use HasFactory;

    protected $fillable = ['organization_id', 'lgu_id', 'grantee_id', 'created_by', 'authority_reference', 'expires_at', 'revoked_at'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['expires_at' => 'immutable_datetime', 'revoked_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function grantee(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'grantee_id');
    }
}
