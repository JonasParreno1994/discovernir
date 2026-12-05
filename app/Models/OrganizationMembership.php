<?php

namespace App\Models;

use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use Database\Factories\OrganizationMembershipFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $organization_id
 * @property int $user_id
 * @property int|null $lgu_id
 * @property MembershipRole $role
 * @property MembershipStatus $status
 * @property-read Organization $organization
 * @property-read User $user
 */
class OrganizationMembership extends Model
{
    /** @use HasFactory<OrganizationMembershipFactory> */
    use HasFactory;

    protected $fillable = ['organization_id', 'user_id', 'lgu_id', 'role', 'status', 'approved_by', 'approved_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['role' => MembershipRole::class, 'status' => MembershipStatus::class, 'approved_at' => 'datetime'];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @param Builder<OrganizationMembership> $query */
    public function scopeEligible(Builder $query, User $user): void
    {
        $query->where('user_id', $user->id)->where('status', MembershipStatus::Approved)
            ->whereHas('user', fn ($users) => $users->where('status', 'active'))->whereHas('organization', fn ($organizations) => $organizations->available());
    }

    /** @param Builder<OrganizationMembership> $query */
    public function scopeEligibleEnterprise(Builder $query, User $user): void
    {
        $query->eligible($user)->whereIn('role', [MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff])
            ->whereHas('organization', fn ($organizations) => $organizations->where('type', OrganizationType::Enterprise));
    }
}
