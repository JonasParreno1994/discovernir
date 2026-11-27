<?php

namespace App\Services;

use App\Models\DataSource;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ArrivalSources
{
    public const TYPES = ['administrative_register', 'survey', 'ticketing', 'accommodation_register', 'manual_report', 'other'];

    public const AUTHORITIES = ['reported', 'official_document', 'estimated'];

    public function __construct(private ArrivalAccess $access, private Audit $audit) {}

    /** @param array<string,mixed> $data */
    public function create(User $actor, array $data): DataSource
    {
        Gate::forUser($actor)->authorize('create', DataSource::class);

        return DB::transaction(function () use ($actor, $data) {
            $protocol = [];
            foreach (['source_type', 'authority_status', 'methodology', 'coverage', 'deduplication_method'] as $key) {
                $protocol[] = mb_strtolower(preg_replace('/\s+/u', ' ', trim((string) ($data[$key] ?? ''))) ?? '');
            }
            $source = DataSource::query()->create([...$data, 'organization_id' => $this->access->organization()->id,
                'created_by' => $actor->id, 'protocol_hash' => hash('sha256', json_encode($protocol, JSON_THROW_ON_ERROR))]);
            $this->audit->record($actor, 'arrivals.source_registered', $source, $source->organization_id);

            return $source;
        });
    }
}
