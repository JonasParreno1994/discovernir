<?php

namespace App\Http\Controllers\Arrivals;

use App\Enums\OrganizationType;
use App\Http\Controllers\Controller;
use App\Models\AccommodationHistoryBatch;
use App\Models\Organization;
use App\Services\AccommodationHistory;
use App\Services\Audit;
use App\Services\GovernmentScope;
use App\Services\OrganizationContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class AccommodationHistoryController extends Controller
{
    public function __construct(private OrganizationContext $context, private GovernmentScope $government) {}

    public function index(Request $request): Response
    {
        $office = $this->uploadOffice();
        $filter = $request->validate(['status' => ['nullable', Rule::in(['submitted', 'verified', 'rejected'])]]);
        $batches = $this->visible()->with(['establishment:id,name', 'organization:id,name,lgu_id', 'organization.lgu:id,name'])
            ->when($filter['status'] ?? null, fn ($query, $status) => $query->where('accommodation_history_batches.status', $status));

        if (! $office) {
            $batches->leftJoin('organizations as reporting_offices', 'reporting_offices.id', '=', 'accommodation_history_batches.organization_id')
                ->leftJoin('lgus', 'lgus.id', '=', 'reporting_offices.lgu_id')
                ->orderBy('lgus.name')->orderBy('lgus.id');
        }

        return Inertia::render('accommodation-history/index', [
            'canUpload' => $office !== null,
            'establishments' => $office ? $this->establishments($office)->orderBy('name')->get(['id', 'name']) : [],
            'status' => $filter['status'] ?? '',
            'batches' => $batches->latest('accommodation_history_batches.id')
                ->paginate(20, ['accommodation_history_batches.*'])->withQueryString(),
        ]);
    }

    public function template(string $kind): HttpResponse
    {
        abort_unless($this->uploadOffice() !== null, 403);

        return response(implode(',', AccommodationHistory::HEADERS[$kind])."\r\n", 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="accommodation-'.$kind.'.csv"',
        ]);
    }

    public function store(Request $request, AccommodationHistory $history): RedirectResponse
    {
        $office = $this->uploadOffice();
        abort_unless($office !== null, 403);
        $data = $request->validate([
            'establishment_id' => ['required', 'integer', 'min:1'],
            'kind' => ['required', Rule::in(array_keys(AccommodationHistory::HEADERS))],
            'file' => ['required', 'file', 'extensions:csv', 'mimetypes:text/plain,text/csv,application/csv', 'max:2048'],
        ]);
        $establishment = $this->establishments($office)->whereKey($data['establishment_id'])->first();
        if (! $establishment) {
            throw ValidationException::withMessages(['establishment_id' => 'Select a registered establishment in your LGU.']);
        }

        $batch = $history->submit($request->user(), $office, $establishment, $data['kind'], $data['file']);

        return to_route('accommodation-history.show', $batch)->with('success', 'Accommodation history submitted for review.');
    }

    public function show(Request $request, int $batch): Response
    {
        $record = $this->visible()->with(['establishment:id,name', 'organization:id,name'])->findOrFail($batch);

        return Inertia::render('accommodation-history/show', [
            'batch' => $record,
            'records' => DB::table('accommodation_history_records')->where('batch_id', $record->id)
                ->orderBy('period_start')->orderBy('room_type')->orderBy('id')->paginate(25),
            'canReview' => $this->government->canReview() && $record->status === 'submitted' && $record->submitted_by !== $request->user()->id,
        ]);
    }

    public function review(Request $request, int $batch, Audit $audit): RedirectResponse
    {
        abort_unless($this->government->canReview(), 403);
        $data = $request->validate([
            'decision' => ['required', Rule::in(['verified', 'rejected'])],
            'reason' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        DB::transaction(function () use ($request, $batch, $data, $audit) {
            $record = $this->visible()->lockForUpdate()->findOrFail($batch);
            abort_if($record->submitted_by === $request->user()->id, 403);
            if ($record->status !== 'submitted') {
                throw ValidationException::withMessages(['decision' => 'This batch has already been reviewed.']);
            }
            $record->update([
                'status' => $data['decision'], 'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(), 'review_reason' => $data['reason'],
            ]);
            $audit->record($request->user(), 'accommodation_history.'.$record->status, $record, $record->organization_id);
        });

        return to_route('accommodation-history.show', $batch)->with('success', 'Review recorded.');
    }

    /** @return Builder<AccommodationHistoryBatch> */
    private function visible(): Builder
    {
        $query = AccommodationHistoryBatch::query();
        $office = $this->uploadOffice();
        if ($office) {
            return $query->where('organization_id', $office->id);
        }

        abort_unless($this->government->canReview(), 403);

        return $query->whereIn('accommodation_history_batches.organization_id', $this->government->offices()->select('id'));
    }

    private function uploadOffice(): ?Organization
    {
        $membership = $this->context->membership();

        return $this->context->canViewEnterpriseArrivals($membership) ? $membership->organization : null;
    }

    /** @return Builder<Organization> */
    private function establishments(Organization $office): Builder
    {
        return Organization::query()->where('type', OrganizationType::Enterprise)->where('lgu_id', $office->lgu_id);
    }
}
