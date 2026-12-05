<?php

namespace App\Models;

use App\Enums\AccountStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;

/** @property string $credential_fingerprint */
#[Fillable(['user_id', 'token_hash', 'credential_fingerprint', 'expires_at'])]
#[Hidden(['token_hash', 'credential_fingerprint'])]
abstract class MobileAccountSession extends Model
{
    use MassPrunable;

    public static function issueFor(User $user): string
    {
        $token = bin2hex(random_bytes(32));
        static::query()->create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'credential_fingerprint' => self::credentialFingerprint($user),
            'expires_at' => now()->addDays(30),
        ]);

        return $token;
    }

    public static function authenticate(Request $request): ?User
    {
        $token = $request->bearerToken();
        if (! is_string($token) || strlen($token) !== 64 || ! ctype_xdigit($token)) {
            return null;
        }

        $session = static::query()->with('user')->where('token_hash', hash('sha256', $token))
            ->where('expires_at', '>', now())->first();
        $user = $session?->user;
        if (! $session || ! $user || $user->status !== AccountStatus::Active
            || ! hash_equals($session->credential_fingerprint, self::credentialFingerprint($user))
            || ! static::eligibleForPortal($user)) {
            return null;
        }

        $request->attributes->set(static::class, $session);

        return $user;
    }

    public static function eligibleForPortal(User $user): bool
    {
        return true;
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return Builder<static> */
    public function prunable(): Builder
    {
        return static::query()->where('expires_at', '<=', now());
    }

    private static function credentialFingerprint(User $user): string
    {
        return hash('sha256', $user->email.'|'.$user->password.'|'.$user->two_factor_secret.'|'.$user->two_factor_confirmed_at);
    }
}
