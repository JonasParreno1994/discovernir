<?php

namespace App\Services;

use App\Enums\MembershipRole;
use App\Enums\ObservationStatus;
use App\Enums\OrganizationType;
use App\Models\ArrivalObservation;
use App\Models\Organization;
use App\Models\ReportingGrant;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class ArrivalAccess
{
    public function __construct(private OrganizationContext $context, private GovernmentScope $government) {}

    public function canEnter(): bool
    {
        return in_array($this->context->membership()?->role, [MembershipRole::LguAdmin, MembershipRole::LguStaff, MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff], true);
    }

    public function canReview(): bool
    {
        return $this->context->membership()?->role === MembershipRole::LguAdmin || $this->government->canReview();
    }

    public function canManageGrants(): bool
    {
        return $this->context->membership()?->role === MembershipRole::LguAdmin;
    }

    public function canAggregate(): bool
    {
        return $this->government->canReview() || in_array($this->context->membership()?->role, [MembershipRole::RegionalAnalyst, MembershipRole::ProvincialAnalyst], true);
    }

    public function organization(): Organization
    {
        $membership = $this->context->membership();
        if ($membership === null) {
            abort(403);
        }

        return $membership->organization;
    }

    public function owns(ArrivalObservation $observation): bool
    {
        return $this->canEnter() && $this->organization()->id === $observation->organization_id;
    }

    public function canSee(ArrivalObservation $observation): bool
    {
        $approvedLocal = $this->canEnter() && $this->organization()->type === OrganizationType::Lgu
            && $this->organization()->lgu_id === $observation->lgu_id
            && in_array($observation->status, [ObservationStatus::Verified, ObservationStatus::Corrected], true)
            && $observation->organization->is_active && $observation->organization->verification_status->value === 'verified';

        $governmentReview = $this->government->containsLgu($observation->lgu_id) && $observation->status !== ObservationStatus::Draft
            && $observation->organization->is_active && $observation->organization->verification_status->value === 'verified';

        return $this->owns($observation) || $approvedLocal || $governmentReview || ($this->canManageGrants() && $this->organization()->lgu_id === $observation->lgu_id
            && $observation->status !== ObservationStatus::Draft && $observation->organization->is_active
            && $observation->organization->verification_status->value === 'verified');
    }

    /**
     * @return Builder<ArrivalObservation> */
    public function ownQuery(): Builder
    {
        abort_unless($this->canEnter(), 403);

        return ArrivalObservation::query()->where('organization_id', $this->organization()->id);
    }

    /**
     * @return Builder<ArrivalObservation> */
    public function reviewQuery(): Builder
    {
        abort_unless($this->canReview(), 403);

        return ArrivalObservation::query()->when($this->government->canReview(),
            fn ($query) => $query->whereIn('lgu_id', $this->government->lgus()->select('id')),
            fn ($query) => $query->where('lgu_id', $this->organization()->lgu_id))
            ->where('status', ObservationStatus::Submitted)->whereHas('organization', fn ($q) => $q->available());
    }

    public function canBulkReview(): bool
    {
        return $this->context->membership()?->role === MembershipRole::ProvincialAdmin;
    }

    public function canBulkReviewLgu(int $lguId): bool
    {
        return $this->canBulkReview() && $this->government->containsLgu($lguId);
    }

    /** @return Builder<ArrivalObservation> */
    public function bulkReviewQuery(User $reviewer, int $lguId): Builder
    {
        abort_unless($this->canBulkReviewLgu($lguId), 403);

        return $this->reviewQuery()->where('lgu_id', $lguId)
            ->whereRaw('created_by IS DISTINCT FROM ?', [$reviewer->id])
            ->whereRaw('submitted_by IS DISTINCT FROM ?', [$reviewer->id])
            ->orderBy('id');
    }

    public function permittedGrantee(Organization $grantee): bool
    {
        $lgu = $this->organization()->lgu;

        return $lgu !== null && $grantee->is_active && $grantee->verification_status->value === 'verified'
            && (($grantee->type === OrganizationType::Region && $grantee->region_id === $lgu->province->region_id)
                || ($grantee->type === OrganizationType::Province && $grantee->province_id === $lgu->province_id));
    }

    /**
     * @return Builder<ReportingGrant> */
    public function grants(): Builder
    {
        abort_unless($this->canAggregate(), 403);
        $organization = $this->organization();

        return ReportingGrant::query()->where('grantee_id', $organization->id)->whereNull('revoked_at')->where('expires_at', '>', now())
            ->whereHas('organization', fn ($q) => $q->available()->where('type', OrganizationType::Lgu)
                ->whereHas('lgu', fn ($lgu) => $organization->type === OrganizationType::Region
                    ? $lgu->whereHas('province', fn ($p) => $p->where('region_id', $organization->region_id))
                    : $lgu->where('province_id', $organization->province_id)));
    }

    /** @return Builder<Organization> */
    public function reportingOffices(): Builder
    {
        abort_unless($this->canAggregate(), 403);

        return Organization::query()->available()->where('type', OrganizationType::Lgu)
            ->where(fn ($query) => $query->whereIn('id', $this->grants()->select('organization_id'))
                ->when($this->government->canReview(), fn ($query) => $query->orWhereIn('lgu_id', $this->government->lgus()->select('id'))));
    }
}
