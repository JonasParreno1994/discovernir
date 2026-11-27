<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\CorrectObservationRequest;
use App\Http\Requests\Arrivals\ReviewObservationRequest;
use App\Http\Requests\Arrivals\SubmitObservationRequest;
use App\Http\Requests\Arrivals\VoidObservationRequest;
use App\Models\ArrivalObservation;
use App\Services\ArrivalWriter;
use Illuminate\Http\RedirectResponse;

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

    public function void(VoidObservationRequest $request, ArrivalObservation $observation, ArrivalWriter $writer): RedirectResponse
    {
        $writer->void($request->user(), $observation, $request->validated());

        return to_route('arrivals.show', $observation)->with('success', 'Observation withdrawn from reports. Its provenance and history remain available.');
    }
}
