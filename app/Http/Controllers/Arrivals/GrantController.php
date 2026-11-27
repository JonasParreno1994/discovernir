<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\RevokeGrantRequest;
use App\Http\Requests\Arrivals\StoreGrantRequest;
use App\Models\ReportingGrant;
use App\Services\ArrivalGrants;
use App\Services\ArrivalQueries;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class GrantController extends Controller
{
    public function index(ArrivalQueries $queries): Response
    {
        return Inertia::render('arrivals/sharing', $queries->sharing());
    }

    public function store(StoreGrantRequest $request, ArrivalGrants $grants): RedirectResponse
    {
        $grants->create($request->user(), $request->validated());

        return to_route('arrival-sharing.index')->with('success', 'Time-limited access to approved LGU-wide aggregate figures granted.');
    }

    public function revoke(RevokeGrantRequest $request, ReportingGrant $grant, ArrivalGrants $grants): RedirectResponse
    {
        $grants->revoke($request->user(), $grant, $request->validated('reason'));

        return to_route('arrival-sharing.index')->with('success', 'Reporting access revoked.');
    }
}
