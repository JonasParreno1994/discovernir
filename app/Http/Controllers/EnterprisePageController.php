<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveEnterprisePageRequest;
use App\Models\Organization;
use App\Services\EnterprisePages;
use App\Services\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class EnterprisePageController extends Controller
{
    public function __construct(private EnterprisePages $pages, private OrganizationContext $context) {}

    public function index(): Response
    {
        return Inertia::render('admin/enterprise-pages', [
            'enterprises' => $this->pages->organizations()->with('lgu:id,name')->orderBy('name')->orderBy('id')
                ->paginate(20, ['id', 'name', 'lgu_id'])->through(fn ($organization) => [
                    'id' => $organization->id,
                    'name' => $organization->name,
                    'lgu' => $organization->lgu?->name,
                    'url' => route('display-settings.enterprise-pages.edit', $organization),
                ]),
        ]);
    }

    public function edit(Request $request): Response
    {
        $admin = $request->route('organization') !== null;
        $organization = $this->enterprise($request);
        $page = $this->pages->page($organization);
        $slug = $this->pages->publishedSlug($organization);
        $prefix = $admin ? 'display-settings.enterprise-pages.' : 'enterprise.page.';
        $parameters = $admin ? ['organization' => $organization] : [];

        return Inertia::render('enterprise/page-settings', [
            'enterpriseName' => $organization->name,
            'content' => $page->content ?? (object) [],
            'version' => $page->version ?? 0,
            'photos' => $this->pages->gallery($organization, fn ($photo) => route($prefix.'photo', [...$parameters, 'photo' => $photo]))
                ->map(fn (array $photo) => [
                    ...$photo,
                    'cover_url' => route($prefix.'cover', [...$parameters, 'photo' => $photo['reference']]),
                    'remove_url' => route($prefix.'remove-photo', [...$parameters, 'photo' => $photo['reference']]),
                ]),
            'photoLimit' => EnterprisePages::PHOTO_LIMIT,
            'publicUrl' => $slug ? route('tourism.business', $slug) : route('tourism.enterprise-profile', $organization->enterpriseApplication),
            'hasPublishedListing' => $slug !== null,
            'updateUrl' => route($prefix.'update', $parameters),
            'uploadUrl' => route($prefix.'upload', $parameters),
            'adminIndexUrl' => $admin ? route('display-settings.enterprise-pages.index') : null,
        ]);
    }

    public function update(SaveEnterprisePageRequest $request): RedirectResponse
    {
        $organization = $this->enterprise($request);
        $this->pages->update($request->user(), $organization, $request->safe()->except('version'), $request->integer('version'));

        return back()->with('success', 'Enterprise page saved.');
    }

    public function upload(Request $request): RedirectResponse
    {
        $organization = $this->enterprise($request);
        $data = $request->validate([
            'photo' => ['required', File::image()->max(4096)->dimensions(Rule::dimensions()->maxWidth(2400)->maxHeight(1600)), 'mimes:jpg,jpeg,png,webp'],
            'alt_text' => ['required', 'string', 'max:200'],
        ]);
        $this->pages->addPhoto($request->user(), $organization, $data['photo'], $data['alt_text']);

        return back()->with('success', 'Gallery photo added.');
    }

    public function photo(Request $request): HttpResponse
    {
        return $this->pages->photo($this->enterprise($request), $request->route('photo'));
    }

    public function cover(Request $request): RedirectResponse
    {
        $this->pages->setCover($request->user(), $this->enterprise($request), $request->route('photo'));

        return back()->with('success', 'Cover photo updated.');
    }

    public function removePhoto(Request $request): RedirectResponse
    {
        $this->pages->removePhoto($request->user(), $this->enterprise($request), $request->route('photo'));

        return back()->with('success', 'Gallery photo removed.');
    }

    private function enterprise(Request $request): Organization
    {
        if (($id = $request->route('organization')) !== null) {
            return $this->pages->organizations()->whereKey($id)->firstOrFail();
        }
        abort_unless($this->context->hasEnterpriseApplicationApproval(), 403);

        return $this->context->membership()->organization;
    }
}
