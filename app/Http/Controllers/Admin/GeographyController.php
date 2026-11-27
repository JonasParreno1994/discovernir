<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\GeographyImport;
use App\Models\Lgu;
use App\Models\Province;
use App\Models\Region;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GeographyController extends Controller
{
    public function index(Request $request): Response
    {
        $search = mb_substr((string) $request->query('search', ''), 0, 100);

        return Inertia::render('admin/geography', ['lgus' => Lgu::query()->with('province:id,name')->withCount(['organizations as participating_offices_count' => fn ($q) => $q->available()->where('type', 'lgu')])->when($search !== '', fn ($q) => $q->where('name', 'ilike', '%'.$search.'%'))->orderBy('name')->paginate(20)->withQueryString(),
            'coverage' => ['regions' => Region::query()->count(), 'provinces' => Province::query()->count(), 'cities' => Lgu::query()->where('classification', '!=', 'municipality')->count(), 'municipalities' => Lgu::query()->where('classification', 'municipality')->count(), 'participating' => Lgu::query()->whereHas('organizations', fn ($q) => $q->available()->where('type', 'lgu'))->count()],
            'release' => GeographyImport::query()->orderByDesc('release_date')->first(), 'search' => $search]);
    }
}
