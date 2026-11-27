<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\StoreSourceRequest;
use App\Models\DataSource;
use App\Models\MetricDefinition;
use App\Services\ArrivalAccess;
use App\Services\ArrivalSources;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SourceController extends Controller
{
    public function index(ArrivalAccess $access): Response
    {
        Gate::authorize('viewAny', DataSource::class);

        return Inertia::render('arrivals/sources', ['sources' => DataSource::query()->where('organization_id', $access->organization()->id)->orderByDesc('id')->paginate(20),
            'metrics' => MetricDefinition::query()->orderBy('code')->orderByDesc('version')->get(), 'sourceTypes' => ArrivalSources::TYPES, 'authorities' => ArrivalSources::AUTHORITIES]);
    }

    public function store(StoreSourceRequest $request, ArrivalSources $sources): RedirectResponse
    {
        $sources->create($request->user(), $request->validated());

        return to_route('arrival-sources.index')->with('success', 'Source registered. Register a new source if its provenance changes.');
    }
}
