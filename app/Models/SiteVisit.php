<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One page view or form submission on the website, by a guest or a signed-in user.
 *
 * @property int $id
 * @property string $visitor_key
 * @property int|null $user_id
 * @property string $method
 * @property string|null $route_name
 * @property string $path
 * @property string $activity
 * @property string $device
 * @property string|null $ip_address
 * @property-read User|null $user
 */
class SiteVisit extends Model
{
    use MassPrunable;

    /** Visits older than this many days are removed by `model:prune`. */
    public const RETENTION_DAYS = 365;

    protected $fillable = ['visitor_key', 'user_id', 'method', 'route_name', 'path', 'activity', 'device', 'ip_address', 'created_at'];

    public $timestamps = false;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['created_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return Builder<static> */
    public function prunable(): Builder
    {
        return static::query()->where('created_at', '<', now()->subDays(self::RETENTION_DAYS));
    }
}
