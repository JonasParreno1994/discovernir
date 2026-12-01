<?php

namespace App\Services;

use App\Enums\ObservationStatus;
use App\Models\ArrivalObservation;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ArrivalWriter
{
    public function __construct(private ArrivalAccess $access, private ArrivalValidation $validation, private Audit $audit) {}

    public function lockLgu(int $lguId): void
    {
        DB::select('SELECT pg_advisory_xact_lock(1886404, ?)', [$lguId]);
    }

    /**
     * @param array<string,mixed> $data */
    public function create(User $actor, array $data, ?int $batchId = null): ArrivalObservation
    {
        return DB::transaction(function () use ($actor, $data, $batchId) {
            Gate::forUser($actor)->authorize('create', ArrivalObservation::class);
            $organization = $this->access->organization();
            $this->lockLgu((int) $organization->lgu_id);
            $clean = $this->validation->validate($data, $organization);
            $observation = ArrivalObservation::query()->create([...$clean, 'organization_id' => $organization->id, 'lgu_id' => $organization->lgu_id,
                'batch_id' => $batchId, 'created_by' => $actor->id, 'status' => ObservationStatus::Draft]);
            $this->audit->record($actor, 'arrivals.drafted', $observation, $organization->id, ['batch_id' => $batchId]);

            return $observation;
        });
    }

    /**
     * @param array<string,mixed> $data */
    public function correct(User $actor, ArrivalObservation $observation, array $data): ArrivalObservation
    {
        return DB::transaction(function () use ($actor, $observation, $data) {
            $record = $this->locked($observation);
            Gate::forUser($actor)->authorize('correct', $record);
            $this->token($record, $data);
            $this->assertNoSuccessor($record);
            $clean = $this->validation->validate([...$this->row($record), 'value' => $data['value'], 'source_id' => $data['source_id']], $record->organization, [$record->id]);
            $correction = ArrivalObservation::query()->create([...$clean, 'organization_id' => $record->organization_id, 'lgu_id' => $record->lgu_id,
                'created_by' => $actor->id, 'status' => ObservationStatus::Draft, 'replaces_id' => $record->id,
                'revision' => $record->revision + 1, 'correction_reason' => $data['reason']]);
            $this->audit->record($actor, 'arrivals.correction_drafted', $correction, $record->organization_id, ['replaces_id' => $record->id, 'reason' => $data['reason']]);

            return $correction;
        });
    }

    /**
     * @param array<string,mixed> $data */
    public function submit(User $actor, ArrivalObservation $observation, array $data): void
    {
        DB::transaction(function () use ($actor, $observation, $data) {
            $record = $this->locked($observation);
            Gate::forUser($actor)->authorize('submit', $record);
            $this->token($record, $data);
            $clean = $this->validation->validate($this->row($record), $record->organization, array_values(array_filter([$record->id, $record->replaces_id])));
            $record->update(['status' => ObservationStatus::Submitted, 'submitted_at' => now(), 'submitted_by' => $actor->id,
                'quality_flags' => $clean['quality_flags'], 'lock_version' => $record->lock_version + 1]);
            $this->audit->record($actor, 'arrivals.submitted', $record, $record->organization_id);
        });
    }

    /**
     * @param array<string,mixed> $data */
    public function review(User $actor, ArrivalObservation $observation, array $data): void
    {
        DB::transaction(function () use ($actor, $observation, $data) {
            $record = $this->locked($observation);
            Gate::forUser($actor)->authorize('review', $record);
            $this->token($record, $data);
            $approved = $data['decision'] === 'approve';
            if ($approved) {
                $clean = $this->validation->validate($this->row($record), $record->organization, array_values(array_filter([$record->id, $record->replaces_id])));
                if ($record->replaces_id) {
                    $previous = ArrivalObservation::query()->lockForUpdate()->findOrFail($record->replaces_id);
                    if (! in_array($previous->status, [ObservationStatus::Verified, ObservationStatus::Rejected], true)) {
                        throw ValidationException::withMessages(['decision' => 'The previous observation changed. Reconcile the correction first.']);
                    }
                    $previous->update(['status' => ObservationStatus::Corrected, 'lock_version' => $previous->lock_version + 1]);
                }
            }
            $record->update(['status' => $approved ? ObservationStatus::Verified : ObservationStatus::Rejected, 'reviewed_by' => $actor->id,
                'reviewed_at' => now(), 'review_notes' => $data['reason'], 'quality_flags' => $clean['quality_flags'] ?? $record->quality_flags,
                'lock_version' => $record->lock_version + 1]);
            $this->audit->record($actor, $approved ? 'arrivals.verified' : 'arrivals.rejected', $record, $record->organization_id,
                ['reason' => $data['reason'], 'replaces_id' => $record->replaces_id]);
        });
    }

    /** @param array<int, int> $versions */
    public function bulkReviewToken(array $versions): string
    {
        return hash('sha256', json_encode($versions, JSON_THROW_ON_ERROR));
    }

    /** @param array<string,mixed> $data */
    public function reviewLgu(User $actor, int $lguId, array $data): int
    {
        return DB::transaction(function () use ($actor, $lguId, $data) {
            $query = $this->access->bulkReviewQuery($actor, $lguId);
            $this->lockLgu($lguId);
            $observations = $query->get(['id', 'lgu_id', 'lock_version']);

            if ($observations->isEmpty() || ! hash_equals($this->bulkReviewToken($observations->pluck('lock_version', 'id')->all()), $data['queue_token'])) {
                throw ValidationException::withMessages(['queue_token' => 'The review queue changed. Reload it and review the current submissions before trying again.']);
            }

            foreach ($observations as $observation) {
                try {
                    $this->review($actor, $observation, [...$data, 'lock_version' => $observation->lock_version]);
                } catch (ValidationException $exception) {
                    throw ValidationException::withMessages([
                        'bulk_review' => "Observation #{$observation->id}: ".$exception->validator->errors()->first().' Review this observation individually before retrying.',
                    ]);
                }
            }

            return $observations->count();
        });
    }

    /**
     * @param array<string,mixed> $data */
    public function void(User $actor, ArrivalObservation $observation, array $data): void
    {
        DB::transaction(function () use ($actor, $observation, $data) {
            $record = $this->locked($observation);
            Gate::forUser($actor)->authorize('void', $record);
            $this->token($record, $data);
            $this->assertNoSuccessor($record);
            $record->update(['status' => ObservationStatus::Voided, 'void_reason' => $data['reason'], 'lock_version' => $record->lock_version + 1]);
            $this->audit->record($actor, 'arrivals.voided', $record, $record->organization_id, ['reason' => $data['reason']]);
        });
    }

    public function assertNoSuccessor(ArrivalObservation $record): void
    {
        if ($record->corrections()->whereIn('status', ['draft', 'submitted', 'verified'])->exists()) {
            throw ValidationException::withMessages(['observation' => 'Resolve the active correction before changing this observation.']);
        }
    }

    public function locked(ArrivalObservation $record): ArrivalObservation
    {
        $this->lockLgu($record->lgu_id);

        return ArrivalObservation::query()->lockForUpdate()->with(['metric', 'source', 'organization'])->findOrFail($record->id);
    }

    /**
     * @param array<string,mixed> $data */
    public function token(ArrivalObservation $record, array $data): void
    {
        if ($record->lock_version !== (int) $data['lock_version']) {
            throw ValidationException::withMessages(['lock_version' => 'The observation changed. Reload before continuing.']);
        }
    }

    /**
     * @return array<string,mixed> */
    public function row(ArrivalObservation $record): array
    {
        return ['metric_code' => $record->metric->code, 'metric_version' => $record->metric->version, 'source_id' => $record->source_id,
            'reporting_unit' => $record->reporting_unit->value, 'listing_id' => $record->listing_id, 'visitor_origin' => $record->visitor_origin->value,
            'period_start' => $record->period_start->toDateString(), 'period_end' => $record->period_end->toDateString(), 'grain' => $record->grain->value, 'value' => $record->value];
    }
}
