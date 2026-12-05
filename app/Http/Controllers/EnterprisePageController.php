<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveEnterprisePageRequest;
use App\Models\Organization;
use App\Services\EnterprisePages;
use App\Services\OrganizationContext;
use Illuminate\Http\JsonResponse;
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
        $prefix = $admin ? 'display-settings.enterprise-pages.' : 'enterprise.page.';
        $parameters = $admin ? ['organization' => $organization] : [];

        return Inertia::render('enterprise/page-settings', [
            ...$this->editor($organization, $prefix, $parameters),
            'adminIndexUrl' => $admin ? route('display-settings.enterprise-pages.index') : null,
        ]);
    }

    public function editMobile(Request $request): JsonResponse
    {
        return response()->json($this->editor($this->enterprise($request), 'mobile.enterprise.page.', absolute: false));
    }

    /**
     * @param  array<string, Organization>  $parameters
     * @return array<string, mixed>
     */
    private function editor(Organization $organization, string $prefix, array $parameters = [], bool $absolute = true): array
    {
        $page = $this->pages->page($organization);
        $slug = $this->pages->publishedSlug($organization);

        return [
            'enterpriseName' => $organization->name,
            'content' => $page->content ?? (object) [],
            'version' => $page->version ?? 0,
            'photos' => $this->pages->gallery($organization, fn ($photo) => route($prefix.'photo', [...$parameters, 'photo' => $photo], $absolute))
                ->map(fn (array $photo) => [
                    ...$photo,
                    'cover_url' => route($prefix.'cover', [...$parameters, 'photo' => $photo['reference']], $absolute),
                    'remove_url' => route($prefix.'remove-photo', [...$parameters, 'photo' => $photo['reference']], $absolute),
                ]),
            'photoLimit' => EnterprisePages::PHOTO_LIMIT,
            'publicUrl' => $slug ? route('tourism.business', $slug, $absolute) : route('tourism.enterprise-profile', $organization->enterpriseApplication, $absolute),
            'hasPublishedListing' => $slug !== null,
            'updateUrl' => route($prefix.'update', $parameters, $absolute),
            'uploadUrl' => route($prefix.'upload', $parameters, $absolute),
        ];
    }

    public function update(SaveEnterprisePageRequest $request): RedirectResponse
    {
        $organization = $this->enterprise($request);
        $this->pages->update($request->user(), $organization, $request->safe()->except('version'), $request->integer('version'));

        return back()->with('success', 'Enterprise page saved.');
    }

    public function updateMobile(SaveEnterprisePageRequest $request): HttpResponse
    {
        $organization = $this->enterprise($request);
        $this->pages->update($request->user(), $organization, $request->safe()->except('version'), $request->integer('version'));

        return response()->noContent();
    }

    public function upload(Request $request): RedirectResponse
    {
        $this->addPhoto($request);

        return back()->with('success', 'Gallery photo added.');
    }

    public function uploadMobile(Request $request): HttpResponse
    {
        $this->addPhoto($request);

        return response()->noContent();
    }

    private function addPhoto(Request $request): void
    {
        $organization = $this->enterprise($request);
        $data = $request->validate([
            'photo' => ['required', File::image()->max(4096)->dimensions(Rule::dimensions()->maxWidth(2400)->maxHeight(1600)), 'mimes:jpg,jpeg,png,webp'],
            'alt_text' => ['required', 'string', 'max:200'],
        ]);
        $this->pages->addPhoto($request->user(), $organization, $data['photo'], $data['alt_text']);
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

    public function coverMobile(Request $request): HttpResponse
    {
        $this->pages->setCover($request->user(), $this->enterprise($request), $request->route('photo'));

        return response()->noContent();
    }

    public function removePhoto(Request $request): RedirectResponse
    {
        $this->pages->removePhoto($request->user(), $this->enterprise($request), $request->route('photo'));

        return back()->with('success', 'Gallery photo removed.');
    }

    public function removePhotoMobile(Request $request): HttpResponse
    {
        $this->pages->removePhoto($request->user(), $this->enterprise($request), $request->route('photo'));

        return response()->noContent();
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
