<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\CorrectObservationRequest;
use App\Http\Requests\Arrivals\ReviewObservationRequest;
use App\Http\Requests\Arrivals\SubmitObservationRequest;
use App\Http\Requests\Arrivals\VoidObservationRequest;
use App\Models\ArrivalObservation;
use App\Models\Lgu;
use App\Services\ArrivalAccess;
use App\Services\ArrivalWriter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class WorkflowController extends Controller
{
    public function correct(CorrectObservationRequest $request, ArrivalObservation $observation, ArrivalWriter $writer): RedirectResponse
    {
        $record = $writer->correct($request->user(), $observation, $request->validated());

        return to_route('arrivals.show', $record)->with('success', 'Correction drafted. The previous approved value remains in reports until this revision is approved.');
    }

    public function submit(SubmitObservationRequest $request, ArrivalObservation $observation, ArrivalWriter $writer): RedirectResponse
    {
        $writer->submit($request->user(), $observation, $request->validated());

        return to_route('arrivals.show', $observation)->with('success', 'Observation submitted for LGU review.');
    }

    public function review(ReviewObservationRequest $request, ArrivalObservation $observation, ArrivalWriter $writer): RedirectResponse
    {
        $writer->review($request->user(), $observation, $request->validated());

        return to_route('arrivals.show', $observation)->with('success', 'Review decision recorded.');
    }

    public function reviewLgu(Request $request, Lgu $lgu, ArrivalAccess $access, ArrivalWriter $writer): RedirectResponse
    {
        abort_unless($access->canBulkReviewLgu($lgu->id), 403);
        $data = $request->validate([
            ...ReviewObservationRequest::decisionRules(),
            'queue_token' => ['required', 'string', 'size:64'],
        ]);
        $count = $writer->reviewLgu($request->user(), $lgu->id, $data);
        $decision = $data['decision'] === 'approve' ? 'approved' : 'declined';

        return to_route('arrivals.queue', ['lgu' => $lgu->id])->with('success', "$count submissions for {$lgu->name} $decision.");
    }

    public function void(VoidObservationRequest $request, ArrivalObservation $observation, ArrivalWriter $writer): RedirectResponse
    {
        $writer->void($request->user(), $observation, $request->validated());

        return to_route('arrivals.show', $observation)->with('success', 'Observation withdrawn from reports. Its provenance and history remain available.');
    }
}
