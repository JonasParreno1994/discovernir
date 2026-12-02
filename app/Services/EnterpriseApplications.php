<?php

namespace App\Services;

use App\Enums\AccountStatus;
use App\Enums\CatalogKind;
use App\Enums\EnterpriseApplicationStatus as Status;
use App\Enums\MembershipRole;
use App\Enums\MembershipStatus;
use App\Enums\OrganizationType;
use App\Enums\VerificationStatus;
use App\Models\AuditLog;
use App\Models\Barangay;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\EnterpriseApplication;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class EnterpriseApplications
{
    public const DISK = 'enterprise-verification';

    public function __construct(private Audit $audit, private OrganizationContext $context) {}

    public function canRegister(User $user): bool
    {
        return ! EnterpriseApplication::query()->where('user_id', $user->id)
            ->whereNotIn('status', [Status::Rejected, Status::Cancelled])->exists()
            && ! $this->hasEnterpriseMembership($user->id);
    }

    private function hasEnterpriseMembership(int $userId): bool
    {
        return OrganizationMembership::query()->where('user_id', $userId)->where('status', MembershipStatus::Approved)
            ->whereIn('role', [MembershipRole::EnterpriseOwner, MembershipRole::EnterpriseStaff])
            ->whereDoesntHave('organization.enterpriseApplication', fn ($query) => $query->where('status', Status::Cancelled))
            ->exists();
    }

    /** @return array<string, mixed> */
    public function formOptions(?EnterpriseApplication $application = null): array
    {
        $geography = app(LguApplications::class)->geography();

        return [...$geography,
            'barangays' => Barangay::query()->whereIn('lgu_id', $geography['lgus']->modelKeys())->orderBy('name')->get(['id', 'name', 'lgu_id']),
            'categories' => CatalogCategory::query()->where('kind', CatalogKind::Enterprise)
                ->where(fn ($query) => $query->where('is_active', true)->when($application, fn ($query) => $query->orWhereKey($application->category_id)))
                ->orderBy('name')->get(['id', 'name']),
        ];
    }

    /** @param  array<string, mixed>  $data */
    public function save(?User $actor, array $data, ?EnterpriseApplication $application = null): EnterpriseApplication
    {
        $disk = Storage::disk(self::DISK);
        $newPaths = [];
        $retiredPaths = [];
        try {
            foreach (['permit_document' => 'permit_path', 'authorization_document' => 'authorization_path'] as $input => $column) {
                if (isset($data[$input])) {
                    $path = $disk->putFile('documents', $data[$input]);
                    abort_if($path === false, 503);
                    $newPaths[$column] = $path;
                }
            }

            $saved = DB::transaction(function () use ($actor, $data, $application, $newPaths, &$retiredPaths) {
                $lguId = $application->lgu_id ?? (int) $data['lgu_id'];
                Lgu::query()->lockForUpdate()->findOrFail($lguId);
                if ($actor === null) {
                    try {
                        $actor = User::create(['name' => $data['representative_name'], 'email' => $data['email'], 'password' => $data['password']]);
                    } catch (UniqueConstraintViolationException) {
                        throw ValidationException::withMessages(['email' => 'This email is already in use. Sign in to continue.']);
                    }
                }
                if ($application) {
                    $application = EnterpriseApplication::query()->lockForUpdate()->findOrFail($application->id);
                    Gate::forUser($actor)->authorize('update', $application);
                    $this->assertVersion($application, (int) $data['version']);
                } else {
                    User::query()->lockForUpdate()->findOrFail($actor->id);
                    if (! $this->canRegister($actor)) {
                        throw ValidationException::withMessages(['trade_name' => 'Each enterprise needs its own account. This account already has a registration or enterprise workspace.']);
                    }
                }

                $category = CatalogCategory::query()->whereKey($data['category_id'])->where('kind', CatalogKind::Enterprise)
                    ->where(fn ($query) => $query->where('is_active', true)->when($application, fn ($query) => $query->orWhereKey($application->category_id)))
                    ->sharedLock()->first(['id']);
                if (! $category) {
                    throw ValidationException::withMessages(['category_id' => 'Choose an available enterprise category.']);
                }

                $fields = Arr::except($data, ['province_id', 'lgu_id', 'version', 'authorized', 'permit_document', 'authorization_document', 'email', 'password']);
                $permitNumber = $fields['permit_number'] ?? null;
                if ($application?->permit_path && ! isset($newPaths['permit_path']) && $permitNumber !== null
                    && ($permitNumber !== $application->permit_number || $fields['permit_expires_on'] !== $application->permit_expires_on?->toDateString())) {
                    throw ValidationException::withMessages(['permit_document' => 'Upload the updated permit when its number or expiry changes.']);
                }
                $fields = [...$fields, ...$newPaths, 'submission_email' => $actor->email, 'status' => Status::Pending,
                    'permit_number' => $permitNumber, 'permit_key' => $permitNumber ? CatalogWriter::normalizedTitle($permitNumber) : null,
                    'permit_expires_on' => $fields['permit_expires_on'] ?? null,
                    'permit_path' => $newPaths['permit_path'] ?? ($permitNumber ? $application?->permit_path : null)];
                if ($application) {
                    foreach (['permit_path', 'authorization_path'] as $column) {
                        if (isset($application->$column) && array_key_exists($column, $fields) && $fields[$column] !== $application->$column) {
                            $retiredPaths[] = $application->$column;
                        }
                    }
                    $application->update([...$fields, 'version' => $application->version + 1]);
                    $this->audit->record($actor, 'enterprise_application.resubmitted', $application, metadata: ['lgu_id' => $lguId]);

                    return $application;
                }

                $application = EnterpriseApplication::create([...$fields, 'reference' => (string) Str::ulid(),
                    'user_id' => $actor->id, 'lgu_id' => $lguId]);
                $this->audit->record($actor, 'enterprise_application.submitted', $application, metadata: ['lgu_id' => $lguId]);

                return $application;
            });
        } catch (Throwable $exception) {
            $disk->delete(array_values($newPaths));
            throw $exception;
        }
        $disk->delete($retiredPaths);

        return $saved;
    }

    /** @param  array<string, mixed>  $data */
    public function decide(User $actor, EnterpriseApplication $application, array $data): void
    {
        DB::transaction(function () use ($actor, $application, $data) {
            Lgu::query()->lockForUpdate()->findOrFail($application->lgu_id);
            $application = EnterpriseApplication::query()->lockForUpdate()->findOrFail($application->id);
            Gate::forUser($actor)->authorize('decide', $application);
            $this->assertVersion($application, (int) $data['version']);
            $decision = $data['decision'];
            $next = $application->status->decisions()[$decision] ?? null;
            if (! $next) {
                throw ValidationException::withMessages(['decision' => 'This decision is unavailable for the current status.']);
            }
            if (in_array($decision, ['verify', 'approve', 'reinstate'], true)) {
                $this->assertEvidence($application);
            }
            if ($decision === 'approve') {
                $this->activate($actor, $application, $data);
            }
            if (in_array($decision, ['suspend', 'cancel', 'reinstate'], true)) {
                $application->organization()->lockForUpdate()->firstOrFail()->update(['is_active' => $decision === 'reinstate']);
            }
            $previous = $application->status;
            $application->update(['status' => $next, 'version' => $application->version + 1]);
            $this->audit->record($actor, 'enterprise_application.'.$decision, $application, $this->context->membership()->organization_id, [
                'lgu_id' => $application->lgu_id, 'previous_status' => $previous->value, 'status' => $next->value,
                'reason' => $data['reason'], 'checks' => $decision === 'verify' ? ['location', 'permit', 'representative'] : [],
                'enterprise_organization_id' => $application->organization_id, 'directory_listing_id' => $application->directory_listing_id,
            ]);
        });
    }

    private function assertVersion(EnterpriseApplication $application, int $version): void
    {
        if ($application->version !== $version) {
            throw ValidationException::withMessages(['version' => 'This application changed. Reload it before continuing.']);
        }
    }

    private function assertEvidence(EnterpriseApplication $application): void
    {
        if (! $application->permit_number || ! $application->permit_path || ! $application->permit_expires_on
            || $application->permit_expires_on->isBefore(today()) || ! Storage::disk(self::DISK)->exists($application->permit_path)) {
            throw ValidationException::withMessages(['decision' => 'A current business permit and its document are required.']);
        }
        if ($application->applicant?->status !== AccountStatus::Active) {
            throw ValidationException::withMessages(['decision' => 'The applicant needs an active account.']);
        }
    }

    /** @param  array<string, mixed>  $data */
    private function activate(User $actor, EnterpriseApplication $application, array $data): void
    {
        User::query()->lockForUpdate()->findOrFail($application->user_id);
        if ($this->hasEnterpriseMembership($application->user_id)
            || EnterpriseApplication::query()->where('user_id', $application->user_id)->whereKeyNot($application->id)
                ->whereIn('status', [Status::Approved, Status::Suspended])->exists()) {
            throw ValidationException::withMessages(['decision' => 'This account already represents another enterprise. Each enterprise needs its own account.']);
        }
        if (EnterpriseApplication::query()->where('lgu_id', $application->lgu_id)->where('permit_key', $application->permit_key)
            ->whereNotNull('organization_id')->where('status', '!=', Status::Cancelled)->exists()) {
            throw ValidationException::withMessages(['decision' => 'This permit is already attached to a registration in this LGU. Check the matching application.']);
        }
        $matches = $this->directoryMatches($application);
        $existing = isset($data['directory_listing_id']) ? $matches->whereKey($data['directory_listing_id'])->lockForUpdate()->first() : null;
        if (isset($data['directory_listing_id']) && ! $existing) {
            throw ValidationException::withMessages(['directory_listing_id' => 'Select an available matching record from your office directory.']);
        }
        if (! $existing && $this->directoryMatches($application)->exists() && empty($data['directory_checked'])) {
            throw ValidationException::withMessages(['directory_listing_id' => 'Link the matching directory record or confirm it belongs to a different establishment.']);
        }

        $organization = Organization::create([
            'name' => $application->trade_name, 'type' => OrganizationType::Enterprise, 'lgu_id' => $application->lgu_id,
            'contact_email' => $application->business_email, 'contact_phone' => $application->business_phone,
            'is_active' => true, 'verification_status' => VerificationStatus::Verified, 'verified_by' => $actor->id, 'verified_at' => now(),
        ]);
        $organization->memberships()->create(['user_id' => $application->user_id, 'lgu_id' => $application->lgu_id,
            'role' => MembershipRole::EnterpriseOwner, 'status' => MembershipStatus::Approved, 'approved_by' => $actor->id, 'approved_at' => now()]);
        $application->fill(['organization_id' => $organization->id, 'directory_listing_id' => $existing?->id]);
    }

    /** @return Builder<CatalogListing> */
    public function directoryMatches(EnterpriseApplication $application): Builder
    {
        $normalized = CatalogWriter::normalizedTitle($application->trade_name);
        $matchesRevision = fn (Builder $revision) => $revision->where(fn ($match) => $match
            ->where('normalized_title', $normalized)
            ->orWhere(fn ($address) => $address
                ->whereRaw("data->>'barangay_id' = ?", [(string) $application->barangay_id])
                ->whereRaw("lower(data->>'address') = lower(?)", [$application->address]))
            ->when($application->permit_number, fn ($permit) => $permit
                ->orWhereRaw('lower(registration_reference) = lower(?)', [$application->permit_number])));

        return CatalogListing::query()->where('kind', CatalogKind::Enterprise)->where('lgu_id', $application->lgu_id)
            ->where('organization_id', $this->context->membership()?->organization_id)
            ->where(fn ($query) => $query->whereHas('latestRevision', $matchesRevision)->orWhereHas('publishedRevision', $matchesRevision))
            ->whereNotIn('id', EnterpriseApplication::query()->select('directory_listing_id')->whereNotNull('directory_listing_id'));
    }

    /** @return Builder<EnterpriseApplication> */
    public function applicationMatches(EnterpriseApplication $application): Builder
    {
        return EnterpriseApplication::query()->where('lgu_id', $application->lgu_id)->whereKeyNot($application->id)
            ->where(function ($query) use ($application) {
                $query->where(fn ($name) => $name->where('barangay_id', $application->barangay_id)
                    ->whereRaw('lower(trade_name) = lower(?)', [$application->trade_name]))
                    ->orWhere(fn ($address) => $address->whereRaw('lower(legal_name) = lower(?)', [$application->legal_name])
                        ->whereRaw('lower(address) = lower(?)', [$application->address]));
                if ($application->permit_key !== null) {
                    $query->orWhere('permit_key', $application->permit_key);
                }
            });
    }

    /** @return array<int, array<string, mixed>> */
    public function history(EnterpriseApplication $application): array
    {
        return AuditLog::query()->where('subject_type', $application->getMorphClass())->where('subject_id', $application->id)
            ->with('actor:id,name')->orderByDesc('id')->get()
            ->map(fn ($event) => ['id' => $event->id, 'action' => Str::after($event->action, '.'),
                'actor' => $event->actor?->name, 'reason' => $event->metadata['reason'] ?? null,
                'checks' => $event->metadata['checks'] ?? [], 'date' => $event->created_at->toIso8601String()])->all();
    }
}
