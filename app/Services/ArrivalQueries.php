<?php

namespace App\Services;

use App\Enums\ArrivalGrain;
use App\Enums\OrganizationType;
use App\Enums\ReportingUnit;
use App\Enums\VisitorOrigin;
use App\Models\ArrivalObservation;
use App\Models\AuditLog;
use App\Models\CatalogListing;
use App\Models\DataSource;
use App\Models\MetricDefinition;
use App\Models\Organization;
use App\Models\ReportingGrant;
use Illuminate\Support\Facades\Gate;

class ArrivalQueries
{
    public function __construct(private ArrivalAccess $access) {}

    /**
     * @return array<string,mixed> */
    public function options(): array
    {
        $organization = $this->access->organization();

        return ['metrics' => MetricDefinition::query()->orderBy('code')->orderByDesc('version')->get(),
            'sources' => DataSource::query()->where('organization_id', $organization->id)->orderByDesc('id')->limit(500)->get(['id', 'agency', 'document_ref']),
            'listings' => CatalogListing::query()->where('lgu_id', $organization->lgu_id)->whereNotNull('published_revision_id')
                ->whereHas('organization', fn ($q) => $q->available())
                ->when($organization->type === OrganizationType::Enterprise, fn ($q) => $q->where('organization_id', $organization->id))
                ->with('publishedRevision')->orderBy('id')->limit(500)->get()->map(fn ($r) => ['id' => $r->id, 'name' => $r->publishedRevision?->title, 'kind' => $r->kind->value]),
            'reportingUnits' => $organization->type === OrganizationType::Enterprise ? [ReportingUnit::Enterprise] : ReportingUnit::cases(),
            'grains' => ArrivalGrain::cases(), 'origins' => VisitorOrigin::cases()];
    }

    /**
     * @return array<string,mixed> */
    public function detail(ArrivalObservation $record): array
    {
        Gate::authorize('view', $record);
        $record->load(['metric', 'source', 'organization', 'listing.publishedRevision']);

        return ['observation' => $record, 'permissions' => ['submit' => Gate::allows('submit', $record), 'review' => Gate::allows('review', $record),
            'correct' => Gate::allows('correct', $record), 'void' => Gate::allows('void', $record)],
            'history' => AuditLog::query()->where('subject_type', $record->getMorphClass())->where('subject_id', $record->id)->orderByDesc('id')->get(['id', 'action', 'created_at', 'metadata']),
            'corrections' => $record->corrections()->when(! $this->access->owns($record), fn ($query) => $query->where('status', '!=', 'draft'))
                ->orderByDesc('id')->get(['id', 'status', 'revision', 'value', 'correction_reason']),
            'sources' => $this->access->owns($record) ? DataSource::query()->where('organization_id', $record->organization_id)->orderByDesc('id')->limit(500)->get(['id', 'agency', 'document_ref']) : []];
    }

    /**
     * @return array<string,mixed> */
    public function sharing(): array
    {
        Gate::authorize('viewAny', ReportingGrant::class);

        return ['grants' => ReportingGrant::query()->where('organization_id', $this->access->organization()->id)->with('grantee:id,name')->orderByDesc('id')->paginate(20),
            'grantees' => Organization::query()->available()->whereIn('type', ['region', 'province'])->get()->filter(fn ($o) => $this->access->permittedGrantee($o))->values()->map(fn ($o) => $o->only(['id', 'name', 'type'])),
            'independent_city' => $this->access->organization()->lgu->independent_admin_status];
    }
}
