<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\GovernmentScope;
use App\Services\MonthlyWeatherArchive;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class WeatherArchiveController extends Controller
{
    public function template(GovernmentScope $government): Response
    {
        abort_unless($government->canReview(), 403);

        return response(implode(',', MonthlyWeatherArchive::HEADER)."\r\n", 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="monthly-weather-archive.csv"',
        ]);
    }

    public function store(Request $request, GovernmentScope $government, MonthlyWeatherArchive $archive): RedirectResponse
    {
        abort_unless($government->canReview(), 403);
        $data = $request->validate([
            'lgu_id' => ['required', 'integer', 'min:1'],
            'weather_file' => ['required', 'file', 'extensions:csv', 'mimetypes:text/plain,text/csv,application/csv', 'max:2048'],
            'archive_confirmed' => ['accepted'],
        ]);
        $lguId = (int) $data['lgu_id'];
        abort_unless($government->offices()->where('lgu_id', $lguId)->exists(), 404);

        $count = $archive->import($data['weather_file']->getPathname(), $lguId, (int) $request->user()->getAuthIdentifier());

        return to_route('admin.tourist-arrivals.readiness')
            ->with('success', "{$count} weather records imported. Existing identical records were skipped.");
    }
}
