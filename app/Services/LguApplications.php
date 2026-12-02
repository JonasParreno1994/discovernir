<?php

namespace App\Services;

use App\Enums\LguApplicationStatus;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Models\Lgu;
use App\Models\LguApplication;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class LguApplications
{
    /** Official NIR PSGC identifier; independent cities remain selectable under their geographic province. */
    public const REGION_CODE = '1800000000';

    public const GEOGRAPHY_CACHE_KEY = 'nir:geography';

    /** @return Builder<Province> */
    private function provinces(): Builder
    {
        return Province::query()->whereHas('region', fn ($q) => $q->where('psgc_code', self::REGION_CODE));
    }

    /**
     * NIR provinces and LGUs for pickers and filters. Shown on most public pages, so the rows
     * are cached; geography model changes clear the cache (see RefreshesGeographyCache).
     *
     * @return array{provinces: EloquentCollection<int, Province>, lgus: EloquentCollection<int, Lgu>}
     */
    public function geography(): array
    {
        /** @var array{provinces: list<array<string, mixed>>, lgus: list<array<string, mixed>>} $rows */
        $rows = Cache::remember(self::GEOGRAPHY_CACHE_KEY, now()->addHour(), fn (): array => [
            'provinces' => $this->provinces()->orderBy('name')->get(['id', 'name'])
                ->map(fn (Province $province) => $province->getAttributes())->all(),
            'lgus' => Lgu::query()->whereIn('province_id', $this->provinces()->select('id'))->orderBy('name')
                ->get(['id', 'province_id', 'psgc_code', 'name'])->map(fn (Lgu $lgu) => $lgu->getAttributes())->all(),
        ]);

        return ['provinces' => Province::hydrate($rows['provinces']), 'lgus' => Lgu::hydrate($rows['lgus'])];
    }

    /** Clears the cached geography once the current transaction commits. */
    public static function forgetGeography(): void
    {
        DB::afterCommit(fn () => Cache::forget(self::GEOGRAPHY_CACHE_KEY));
    }

    /** @return array<string,mixed> */
    public function rules(mixed $provinceId): array
    {
        $provinceId = is_scalar($provinceId) && ctype_digit((string) $provinceId) ? (int) $provinceId : 0;

        return ['province_id' => ['required', 'integer', Rule::exists('provinces', 'id')->where(fn (QueryBuilder $q) => $q->whereIn('id', $this->provinces()->select('id')->toBase()))],
            'lgu_id' => ['required', 'integer', Rule::exists('lgus', 'id')->where('province_id', $provinceId)],
            'zip_code' => ['required', 'string', 'regex:/^[0-9]{4}$/D'],
            'verification_id' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'role' => ['prohibited'], 'status' => ['prohibited'], 'user_id' => ['prohibited'],
            'organization_id' => ['prohibited'], 'membership_id' => ['prohibited'], 'approved_by' => ['prohibited'],
            'email_verified_at' => ['prohibited'], 'reviewed_by' => ['prohibited']];
    }

    /** @return array<string,mixed> */
    public function reviewRules(): array
    {
        return ['decision' => ['required', Rule::in(['approve', 'reject'])],
            'reason' => ['required', 'string', 'min:10', 'max:2000'],
            'verification_confirmed' => ['required_if:decision,approve', 'accepted_if:decision,approve'],
            'user_id' => ['prohibited'], 'lgu_id' => ['prohibited'], 'role' => ['prohibited'],
            'organization_id' => ['prohibited'], 'membership_id' => ['prohibited']];
    }

    /** @return array<string,mixed> */
    public function summary(LguApplication $application): array
    {
        return ['id' => $application->id, 'lgu' => $application->lgu->name, 'province' => $application->lgu->province->name,
            'independent' => $application->lgu->independent_admin_status, 'status' => $application->status->value,
            'lgu_code' => $application->lgu->psgc_code, 'zip_code' => $application->zip_code,
            'submitted_at' => $application->created_at->toIso8601String(), 'designation' => $application->designation,
            'office_phone' => $application->office_phone, 'statement' => $application->statement,
            'submission_email' => $application->submission_email, 'reviewed_at' => $application->reviewed_at?->toIso8601String(),
            'review_reason' => $application->review_reason, 'reviewer' => $application->reviewer?->name];
    }

    /** @return array<string,mixed> */
    public function mine(User $user): array
    {
        return ['applications' => LguApplication::query()->where('user_id', $user->id)
            ->with(['lgu.province', 'reviewer'])->latest('id')->paginate(10)->through(fn ($app) => $this->summary($app))];
    }

    /** @return Builder<LguApplication> */
    public function reviewQuery(): Builder
    {
        return LguApplication::query()->whereIn('lgu_id', app(GovernmentScope::class)->lgus()->select('id'));
    }

    /** @return array<string,mixed> */
    public function queue(string $status): array
    {
        Gate::authorize('viewAny', LguApplication::class);

        return ['status' => $status, 'statuses' => LguApplicationStatus::cases(),
            'applications' => $this->reviewQuery()->where('status', $status)->with(['user', 'lgu.province', 'reviewer'])
                ->orderBy('id')->paginate(20)->withQueryString()->through(fn ($app) => [
                    ...$this->summary($app), 'applicant' => $app->personnel_name ?? $app->user->name,
                ])];
    }

    /** @return array<string,mixed> */
    public function detail(LguApplication $application): array
    {
        Gate::authorize('review', $application);
        $application->load(['user', 'lgu.province', 'reviewer']);
        $office = Organization::query()->where('type', OrganizationType::Lgu)->where('lgu_id', $application->lgu_id)->first();

        return ['application' => [...$this->summary($application), 'applicant' => $application->personnel_name ?? $application->user->name,
            'current_email' => $application->user->email,
            'has_verification_id' => $application->verification_id_path !== null,
            'account_status' => $application->user->status->value,
            'existing_office' => $office ? ['name' => $office->name, 'active' => $office->is_active, 'verification_status' => $office->verification_status->value] : null,
            'approval_role' => $this->approvalRole($office)->value,
            'other_pending_count' => $this->reviewQuery()->where('lgu_id', $application->lgu_id)->whereKeyNot($application->id)->where('status', LguApplicationStatus::Pending)->count()]];
    }

    public function approvalRole(?Organization $office): MembershipRole
    {
        $hasAdmin = $office && OrganizationMembership::query()->where('organization_id', $office->id)
            ->where('role', MembershipRole::LguAdmin)->where('status', MembershipStatus::Approved)->exists();

        return $hasAdmin ? MembershipRole::LguStaff : MembershipRole::LguAdmin;
    }
}
