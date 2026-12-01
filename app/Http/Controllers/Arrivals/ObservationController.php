<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\StoreObservationRequest;
use App\Models\ArrivalObservation;
use App\Models\Lgu;
use App\Services\ArrivalAccess;
use App\Services\ArrivalQueries;
use App\Services\ArrivalWriter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ObservationController extends Controller
{
    public function index(ArrivalAccess $access): Response
    {
        Gate::authorize('viewAny', ArrivalObservation::class);

        return Inertia::render('arrivals/index', ['observations' => $access->ownQuery()->with(['metric', 'source'])->orderByDesc('id')->paginate(25)]);
    }

    public function create(ArrivalQueries $queries): Response
    {
        Gate::authorize('create', ArrivalObservation::class);

        return Inertia::render('arrivals/create', $queries->options());
    }

    public function store(StoreObservationRequest $request, ArrivalWriter $writer): RedirectResponse
    {
        $record = $writer->create($request->user(), $request->validated());

        return to_route('arrivals.show', $record)->with('success', 'Draft saved. Submit it for independent LGU review.');
    }

    public function show(ArrivalObservation $observation, ArrivalQueries $queries): Response
    {
        return Inertia::render('arrivals/show', $queries->detail($observation));
    }

    public function queue(Request $request, ArrivalAccess $access, ArrivalWriter $writer): Response
    {
        Gate::authorize('moderate', ArrivalObservation::class);
        $queue = $access->reviewQuery();
        $lguId = $request->integer('lgu');
        $selected = $lguId > 0 && $access->canBulkReviewLgu($lguId) ? $lguId : null;
        $lgus = $access->canBulkReview()
            ? Lgu::query()->whereIn('id', (clone $queue)->select('lgu_id'))
                ->when($selected, fn ($query) => $query->orWhere('id', $selected))
                ->orderBy('name')->get(['id', 'name'])
            : [];
        $versions = $selected ? $access->bulkReviewQuery($request->user(), $selected)->pluck('lock_version', 'id')->all() : [];

        return Inertia::render('arrivals/review', [
            'observations' => $queue->when($selected, fn ($query) => $query->where('lgu_id', $selected))
                ->with(['metric', 'source', 'organization'])->orderBy('submitted_at')->orderBy('id')->paginate(25)->withQueryString(),
            'lgus' => $lgus,
            'selectedLgu' => $selected,
            'bulkReview' => $selected && $versions ? ['count' => count($versions), 'token' => $writer->bulkReviewToken($versions)] : null,
        ]);
    }
}
