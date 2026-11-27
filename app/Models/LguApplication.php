<?php

namespace App\Models;

use App\Enums\LguApplicationStatus;
use Database\Factories\LguApplicationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property int $lgu_id
 * @property string $submission_email
 * @property string|null $designation
 * @property string|null $office_phone
 * @property string|null $statement
 * @property string|null $zip_code
 * @property string|null $personnel_name
 * @property string|null $verification_id_path
 * @property LguApplicationStatus $status
 * @property int|null $reviewed_by
 * @property Carbon|null $reviewed_at
 * @property string|null $review_reason
 * @property int|null $organization_id
 * @property int|null $membership_id
 * @property Carbon $created_at
 * @property-read User $user
 * @property-read User|null $reviewer
 * @property-read Lgu $lgu
 */
class LguApplication extends Model
{
    /** @use HasFactory<LguApplicationFactory> */
    use HasFactory;

    protected $fillable = ['user_id', 'lgu_id', 'submission_email', 'designation', 'office_phone', 'statement', 'zip_code', 'personnel_name', 'verification_id_path', 'status', 'reviewed_by', 'reviewed_at', 'review_reason', 'organization_id', 'membership_id'];

    protected $hidden = ['verification_id_path'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['status' => LguApplicationStatus::class, 'reviewed_at' => 'datetime'];
    }

    /** @return BelongsTo<User,$this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Lgu,$this> */
    public function lgu(): BelongsTo
    {
        return $this->belongsTo(Lgu::class);
    }

    /** @return BelongsTo<User,$this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
