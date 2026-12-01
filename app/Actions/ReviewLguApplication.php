<?php

namespace App\Actions;

use App\Enums\AccountStatus;
use App\Enums\LguApplicationStatus;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\LguApplication;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use App\Services\Audit;
use App\Services\LguApplications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class ReviewLguApplication
{
    public function __construct(private Audit $audit, private MembershipAdministration $memberships) {}

    /** @param array<string,mixed> $data */
    public function review(User $actor, LguApplication $application, array $data): void
    {
        $data = Validator::make($data, app(LguApplications::class)->reviewRules())->validate();
        DB::transaction(function () use ($actor, $application, $data) {
            // Serialize competing claims with the existing membership administration lock.
            DB::select('SELECT pg_advisory_xact_lock(1886301)');
            $application = LguApplication::query()->lockForUpdate()->findOrFail($application->id);
            Gate::authorize('review', $application);
            if ($application->status !== LguApplicationStatus::Pending) {
                throw ValidationException::withMessages(['decision' => 'This application has already been reviewed. Reload the page.']);
            }
            $approved = $data['decision'] === 'approve';
            $organization = null;
            $membership = null;
            if ($approved) {
                $user = User::query()->lockForUpdate()->findOrFail($application->user_id);
                if ($user->status !== AccountStatus::Active || $user->email !== $application->submission_email) {
                    throw ValidationException::withMessages(['decision' => 'The applicant account must be active and still use the email submitted with this application.']);
                }
                $organization = Organization::query()->where('type', OrganizationType::Lgu)->where('lgu_id', $application->lgu_id)->lockForUpdate()->first();
                $role = app(LguApplications::class)->approvalRole($organization);
                if ($organization && (! $organization->is_active || $organization->verification_status !== VerificationStatus::Verified)) {
                    throw ValidationException::withMessages(['decision' => 'This office is not active and verified. Resolve its status through office administration first.']);
                }
                if (! $organization) {
                    $organization = Organization::query()->create(['name' => $application->lgu->name.' Tourism Office', 'type' => OrganizationType::Lgu,
                        'lgu_id' => $application->lgu_id, 'is_active' => true, 'verification_status' => VerificationStatus::Verified,
                        'verified_by' => $actor->id, 'verified_at' => now(), 'contact_email' => $application->submission_email, 'contact_phone' => $application->office_phone]);
                    $this->audit->record($actor, 'organization.created', $organization, $organization->id, ['application_id' => $application->id]);
                }
                if (OrganizationMembership::query()->where('user_id', $user->id)->where('organization_id', $organization->id)->exists()) {
                    throw ValidationException::withMessages(['decision' => 'An assignment already exists. Review it through membership administration; this application cannot replace it.']);
                }
                $membership = $this->memberships->save($actor, $organization, $user, ['role' => $role->value, 'status' => MembershipStatus::Approved->value]);
                if (! $user->hasVerifiedEmail()) {
                    DB::afterCommit(fn () => rescue(fn () => $user->sendEmailVerificationNotification()));
                }
            }
            $application->update(['status' => $approved ? LguApplicationStatus::Approved : LguApplicationStatus::Rejected,
                'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_reason' => $data['reason'],
                'organization_id' => $organization?->id, 'membership_id' => $membership?->id]);
            $this->audit->record($actor, $approved ? 'lgu_application.approved' : 'lgu_application.rejected', $application, $organization?->id,
                ['lgu_id' => $application->lgu_id, 'reason' => $data['reason'], 'membership_id' => $membership?->id, 'role' => $membership?->role->value]);
        });
    }
}
