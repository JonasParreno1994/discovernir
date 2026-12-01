<?php

namespace App\Models;

use App\Enums\AccountStatus;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Services\LguApplications;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property AccountStatus $status
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    protected $attributes = ['status' => 'active'];

    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /** @return HasMany<OrganizationMembership, $this> */
    public function memberships(): HasMany
    {
        return $this->hasMany(OrganizationMembership::class);
    }

    /** @return HasMany<OrganizationMembership, $this> */
    public function protectedAdminMemberships(): HasMany
    {
        return $this->memberships()->where('status', MembershipStatus::Approved)
            ->where(fn (Builder $query) => $query->where('role', MembershipRole::PlatformAdmin)
                ->orWhere(fn (Builder $regional) => $regional->where('role', MembershipRole::RegionalAdmin)
                    ->whereHas('organization.region', fn (Builder $regions) => $regions->where('psgc_code', LguApplications::REGION_CODE))));
    }

    /** @return HasMany<LguApplication, $this> */
    public function lguApplications(): HasMany
    {
        return $this->hasMany(LguApplication::class);
    }

    /** @return HasMany<EnterpriseApplication, $this> */
    public function enterpriseApplications(): HasMany
    {
        return $this->hasMany(EnterpriseApplication::class);
    }

    /** @return HasOne<TouristProfile, $this> */
    public function touristProfile(): HasOne
    {
        return $this->hasOne(TouristProfile::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'status' => AccountStatus::class,
            'two_factor_confirmed_at' => 'datetime',
        ];
    }
}
