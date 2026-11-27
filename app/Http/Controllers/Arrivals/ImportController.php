<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\CommitImportRequest;
use App\Http\Requests\Arrivals\PreviewImportRequest;
use App\Http\Requests\Arrivals\ReverseImportRequest;
use App\Models\IngestionBatch;
use App\Services\ArrivalAccess;
use App\Services\ArrivalImports;
use App\Services\ArrivalQueries;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class ImportController extends Controller
{
    public function index(ArrivalAccess $access, ArrivalQueries $queries): Response
    {
        Gate::authorize('viewAny', IngestionBatch::class);

        return Inertia::render('arrivals/imports', ['batches' => IngestionBatch::query()->where('organization_id', $access->organization()->id)->orderByDesc('id')->paginate(20, ['id', 'source_id', 'status', 'error_count', 'created_at']),
            'sources' => $queries->options()['sources']]);
    }

    public function template(): HttpResponse
    {
        Gate::authorize('create', IngestionBatch::class);

        return response(implode(',', ArrivalImports::HEADERS)."\r\n", 200, ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => 'attachment; filename="arrival-template.csv"']);
    }

    public function preview(PreviewImportRequest $request, ArrivalImports $imports): RedirectResponse
    {
        $file = $request->file('file');
        abort_unless($file instanceof UploadedFile, 422);
        $batch = $imports->preview($request->user(), (int) $request->validated('source_id'), $file);

        return to_route('arrival-imports.show', $batch)->with('success', 'Import preview ready. No observations have been written.');
    }

    public function show(Request $request, IngestionBatch $batch, ArrivalImports $imports): Response
    {
        Gate::authorize('view', $batch);
        $page = max(1, min(10, (int) $request->query('page', 1)));

        return Inertia::render('arrivals/import-show', ['batch' => $batch->makeHidden('rows'), 'rows' => array_slice($batch->rows, ($page - 1) * 50, 50),
            'row_count' => count($batch->rows), 'page' => $page, 'preview_hash' => $imports->fingerprint($batch),
            'permissions' => ['commit' => Gate::allows('commit', $batch), 'reverse' => Gate::allows('reverse', $batch)]]);
    }

    public function commit(CommitImportRequest $request, IngestionBatch $batch, ArrivalImports $imports): RedirectResponse
    {
        $imports->commit($request->user(), $batch, $request->validated('preview_hash'));

        return to_route('arrival-imports.show', $batch)->with('success', 'Import submitted for independent LGU review. Approval is still required before reporting.');
    }

    public function reverse(ReverseImportRequest $request, IngestionBatch $batch, ArrivalImports $imports): RedirectResponse
    {
        $imports->reverse($request->user(), $batch, $request->validated('reason'));

        return to_route('arrival-imports.show', $batch)->with('success', 'Import reversed. Counts are excluded from reports and history is preserved.');
    }
}
