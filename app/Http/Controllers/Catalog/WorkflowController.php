<?php

namespace App\Http\Controllers\Catalog;

use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\DeleteListingRequest;
use App\Http\Requests\Catalog\ReviewListingRequest;
use App\Http\Requests\Catalog\SubmitListingRequest;
use App\Http\Requests\Catalog\WithdrawListingRequest;
use App\Models\CatalogListing;
use App\Services\CatalogWorkflow;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;

class WorkflowController extends Controller
{
    public function submit(SubmitListingRequest $request, CatalogListing $listing, CatalogWorkflow $workflow): RedirectResponse
    {
        $workflow->submit($request->user(), $listing, $request->validated());

        return to_route('catalog.show', $listing)->with('success', 'Revision submitted for LGU review.');
    }

    public function review(ReviewListingRequest $request, CatalogListing $listing, CatalogWorkflow $workflow): RedirectResponse
    {
        $workflow->review($request->user(), $listing, $request->validated());

        return to_route('moderation.index')->with('success', 'Review decision recorded.');
    }

    public function withdraw(WithdrawListingRequest $request, CatalogListing $listing, CatalogWorkflow $workflow): RedirectResponse
    {
        $workflow->withdraw($request->user(), $listing, $request->validated());

        return (Gate::allows('view', $listing) ? to_route('catalog.show', $listing) : to_route('moderation.index'))->with('success', 'Listing withdrawn from public access.');
    }

    public function destroy(DeleteListingRequest $request, CatalogListing $listing, CatalogWorkflow $workflow): RedirectResponse
    {
        $workflow->delete($request->user(), $listing, $request->validated());

        return to_route('catalog.index', ['kind' => $listing->kind->value])->with('success', 'Listing archived and its photos removed.');
    }
}
