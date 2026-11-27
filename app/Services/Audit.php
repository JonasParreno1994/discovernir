<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class Audit
{
    /** @param array<string, mixed> $metadata */
    public function record(?User $actor, string $action, ?Model $subject = null, ?int $organizationId = null, array $metadata = []): void
    {
        AuditLog::query()->create(['actor_id' => $actor?->id, 'action' => $action, 'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(), 'organization_id' => $organizationId, 'metadata' => $metadata]);
    }
}
