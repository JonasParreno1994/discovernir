<?php

namespace App\Http\Controllers\Catalog;

use App\Http\Controllers\Controller;
use App\Services\CatalogQueries;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ModerationController extends Controller
{
    public function index(CatalogQueries $queries): Response
    {
        $records = $queries->moderation()->with(['latestRevision', 'publishedRevision', 'organization:id,name'])->orderByDesc('id')->paginate(20);
        $records->through(fn ($listing) => ['id' => $listing->id, 'kind' => $listing->kind, 'organization' => $listing->organization->name,
            'revision' => $listing->latestRevision?->status->value === 'submitted' ? $listing->latestRevision->only(['title', 'status', 'version']) : $listing->publishedRevision?->only(['title', 'status', 'version'])]);

        return Inertia::render('catalog/moderation', ['listings' => $records]);
    }

    public function show(int $listing, CatalogQueries $queries): Response
    {
        $record = $queries->moderation()->findOrFail($listing);
        Gate::authorize('viewReview', $record);

        return Inertia::render('catalog/show', [...$queries->detail($record, true), 'categories' => [], 'barangays' => []]);
    }
}
