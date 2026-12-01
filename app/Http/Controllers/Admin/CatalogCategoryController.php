<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CatalogKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreCategoryRequest;
use App\Http\Requests\Catalog\UpdateCategoryRequest;
use App\Models\CatalogCategory;
use App\Services\CatalogCategories;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CatalogCategoryController extends Controller
{
    public function index(Request $request): Response
    {
        $filter = $request->query('kind');
        $kind = is_string($filter) ? CatalogKind::tryFrom($filter) : null;
        if ($kind === null && Gate::denies('viewAny', CatalogCategory::class)) {
            $kind = CatalogKind::Attraction;
        }
        Gate::authorize('viewAny', [CatalogCategory::class, $kind]);

        return Inertia::render('catalog/categories', [
            'categories' => CatalogCategory::query()->when($kind !== null, fn ($query) => $query->where('kind', $kind))
                ->withExists(['revisions', 'enterpriseApplications'])->orderBy('kind')->orderBy('name')->orderBy('id')->paginate(30)->withQueryString(),
            'kind' => $kind,
            'kinds' => CatalogKind::cases(),
        ]);
    }

    public function store(StoreCategoryRequest $request, CatalogCategories $categories): RedirectResponse
    {
        $categories->save($request->user(), $request->validated());

        return back()->with('success', 'Category created.');
    }

    public function update(UpdateCategoryRequest $request, CatalogCategory $category, CatalogCategories $categories): RedirectResponse
    {
        $categories->save($request->user(), $request->validated(), $category);

        return back()->with('success', 'Category updated. Approved listing snapshots retain their reviewed labels.');
    }

    public function destroy(Request $request, CatalogCategory $category, CatalogCategories $categories): RedirectResponse
    {
        $categories->delete($request->user(), $category);

        return to_route('catalog-categories.index', ['kind' => $category->kind->value])->with('success', 'Category deleted.');
    }
}
