<?php

namespace App\Http\Controllers\Arrivals;

use App\Http\Controllers\Controller;
use App\Http\Requests\Arrivals\ArrivalReportRequest;
use App\Services\ArrivalReports;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    public function index(ArrivalReportRequest $request, ArrivalReports $reports): Response
    {
        return Inertia::render('arrivals/report', $reports->local($request->validated()));
    }

    public function aggregate(ArrivalReportRequest $request, ArrivalReports $reports): Response
    {
        return Inertia::render('arrivals/aggregate', $reports->aggregate($request->validated()));
    }
}
