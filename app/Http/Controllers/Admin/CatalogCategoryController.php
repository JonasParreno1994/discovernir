<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CatalogKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreCategoryRequest;
use App\Http\Requests\Catalog\UpdateCategoryRequest;
use App\Models\CatalogCategory;
use App\Services\CatalogCategories;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CatalogCategoryController extends Controller
{
    public function index(): Response
    {
        Gate::authorize('viewAny', CatalogCategory::class);

        return Inertia::render('catalog/categories', ['categories' => CatalogCategory::query()->orderBy('kind')->orderBy('name')->paginate(30), 'kinds' => CatalogKind::cases()]);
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
}
