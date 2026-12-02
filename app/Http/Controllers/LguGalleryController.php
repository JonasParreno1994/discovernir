<?php

namespace App\Http\Controllers;

use App\Enums\OrganizationType;
use App\Models\Organization;
use App\Services\OrganizationContext;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class LguGalleryController extends Controller
{
    public function index(OrganizationContext $context): Response
    {
        return Inertia::render('lgu-tourism/gallery', [
            'photos' => $this->metadata($this->photos()->where('organization_id', $context->membership()->organization_id)),
        ]);
    }

    public function store(Request $request, OrganizationContext $context): RedirectResponse
    {
        $data = $request->validate([
            'caption' => ['required', 'string', 'max:160'],
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096', 'dimensions:max_width=6000,max_height=6000'],
        ]);
        $organizationId = $context->membership()->organization_id;
        $photo = $data['photo'];

        DB::transaction(function () use ($organizationId, $photo, $data) {
            Organization::query()->lockForUpdate()->findOrFail($organizationId);
            if ($this->photos()->where('organization_id', $organizationId)->count() >= 12) {
                throw ValidationException::withMessages(['photo' => 'The gallery can contain up to 12 photos.']);
            }

            $this->photos()->insert([
                'organization_id' => $organizationId,
                'caption' => $data['caption'],
                'mime' => $photo->getMimeType(),
                'image' => base64_encode($photo->getContent()),
            ]);
        });

        return to_route('lgu-gallery.index')->with('success', 'Photo published.');
    }

    public function destroy(int $photo, OrganizationContext $context): RedirectResponse
    {
        abort_unless($this->photos()->where('organization_id', $context->membership()->organization_id)->where('id', $photo)->delete() > 0, 404);

        return to_route('lgu-gallery.index')->with('success', 'Photo removed.');
    }

    public function show(int $photo): HttpResponse
    {
        $entry = $this->published()->where('id', $photo)->first(['mime', 'image']);
        abort_if($entry === null, 404);

        return response(base64_decode($entry->image), 200, [
            'Content-Type' => $entry->mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'no-store',
        ]);
    }

    /** @return array<int, array<string, mixed>> */
    public function forLgu(int $lguId): array
    {
        return $this->metadata($this->published($lguId));
    }

    private function photos(): Builder
    {
        return DB::table('lgu_gallery_photos');
    }

    private function published(?int $lguId = null): Builder
    {
        return $this->photos()->whereIn('organization_id', Organization::query()->available()
            ->where('type', OrganizationType::Lgu)->whereNotNull('lgu_id')
            ->when($lguId !== null, fn ($query) => $query->where('lgu_id', $lguId))
            ->select('id'));
    }

    /** @return array<int, array<string, mixed>> */
    private function metadata(Builder $query): array
    {
        return $query->orderBy('id')->get(['id', 'caption'])->map(fn ($photo) => [
            'id' => $photo->id,
            'caption' => $photo->caption,
            'url' => route('lgu-gallery.photo', $photo->id, absolute: false),
        ])->all();
    }
}
