<?php

namespace App\Services;

use App\Enums\CatalogKind;
use App\Enums\EnterpriseApplicationStatus;
use App\Enums\OrganizationType;
use App\Models\CatalogListing;
use App\Models\EnterpriseApplication;
use App\Models\EnterprisePage;
use App\Models\EnterprisePagePhoto;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class EnterprisePages
{
    public const PHOTO_LIMIT = 8;

    public function __construct(private Audit $audit) {}

    /** @return Builder<Organization> */
    public function organizations(): Builder
    {
        return Organization::query()->available()->where('type', OrganizationType::Enterprise)
            ->whereHas('enterpriseApplication', fn ($query) => $query->where('status', EnterpriseApplicationStatus::Approved));
    }

    public function publishedSlug(Organization $organization): ?string
    {
        $linked = $organization->enterpriseApplication->directory_listing_id;

        return CatalogListing::query()->publicApproved()->where('kind', CatalogKind::Enterprise)->where('lgu_id', $organization->lgu_id)
            ->where(fn ($query) => $query->where('organization_id', $organization->id)->orWhere('id', $linked))
            ->orderByRaw('CASE WHEN id = ? THEN 0 ELSE 1 END', [$linked])->orderBy('id')->value('slug');
    }

    public function page(Organization $organization): ?EnterprisePage
    {
        return EnterprisePage::query()->where('organization_id', $organization->id)->first();
    }

    public function unlistedProfileOrganization(string $reference): Organization
    {
        $organization = EnterpriseApplication::query()->publicApproved()->where('reference', $reference)
            ->with('organization')->firstOrFail()->organization;
        abort_if($this->publishedSlug($organization) !== null, 404);

        return $organization;
    }

    /**
     * @param  callable(string): string  $photoUrl
     * @return Collection<int, array{reference: string, alt_text: string, url: string}>
     */
    public function gallery(Organization $organization, callable $photoUrl): Collection
    {
        return $this->photos($organization)->orderByDesc('is_cover')->orderBy('id')->get(['reference', 'alt_text'])
            ->map(fn ($photo) => [
                'reference' => $photo->reference,
                'alt_text' => $photo->alt_text,
                'url' => $photoUrl($photo->reference),
            ]);
    }

    /**
     * @param  Collection<array-key, mixed>  $organizationIds
     * @return Collection<array-key, EnterprisePagePhoto>
     */
    public function visibleCovers(Collection $organizationIds): Collection
    {
        $hiddenGalleries = EnterprisePage::query()->whereIn('organization_id', $organizationIds)
            ->where('content->show_gallery', false)->select('organization_id');

        return EnterprisePagePhoto::query()->whereIn('organization_id', $organizationIds)
            ->whereNotIn('organization_id', $hiddenGalleries)
            ->orderByDesc('is_cover')->orderBy('id')
            ->get(['organization_id', 'reference', 'alt_text'])
            ->unique('organization_id')->keyBy('organization_id');
    }

    /** @param  array<string, mixed>  $content */
    public function update(User $actor, Organization $organization, array $content, int $version, bool $merge = false): void
    {
        DB::transaction(function () use ($actor, $organization, $content, $version, $merge) {
            $this->organizations()->lockForUpdate()->findOrFail($organization->id);
            $page = $this->page($organization);
            if (($page->version ?? 0) !== $version) {
                throw ValidationException::withMessages(['version' => 'Page settings changed. Reload this page before saving again.']);
            }

            $page ??= new EnterprisePage(['organization_id' => $organization->id]);
            $page->fill(['content' => $merge ? array_replace($page->content ?? [], $content) : $content, 'version' => $version + 1])->save();
            $this->audit->record($actor, 'enterprise.page_updated', $page, $organization->id);
        });
    }

    public function addPhoto(User $actor, Organization $organization, UploadedFile $photo, string $altText): void
    {
        $jpeg = PageImage::encode($photo, 'photo');
        DB::transaction(function () use ($actor, $organization, $jpeg, $altText) {
            $this->organizations()->lockForUpdate()->findOrFail($organization->id);
            if ($this->photos($organization)->count() >= self::PHOTO_LIMIT) {
                throw ValidationException::withMessages(['photo' => 'The gallery has reached its photo limit.']);
            }
            $photo = EnterprisePagePhoto::create([
                'organization_id' => $organization->id, 'reference' => (string) Str::uuid(),
                'alt_text' => $altText, 'jpeg' => $jpeg,
            ]);
            $this->audit->record($actor, 'enterprise.page_photo_added', $photo, $organization->id);
        });
    }

    public function setCover(User $actor, Organization $organization, string $reference): void
    {
        DB::transaction(function () use ($actor, $organization, $reference) {
            $this->organizations()->lockForUpdate()->findOrFail($organization->id);
            $photo = $this->photos($organization)->where('reference', $reference)->firstOrFail(['id']);
            $this->photos($organization)->where('is_cover', true)->update(['is_cover' => false]);
            $photo->update(['is_cover' => true]);
            $this->audit->record($actor, 'enterprise.page_cover_changed', $photo, $organization->id);
        });
    }

    public function removePhoto(User $actor, Organization $organization, string $reference): void
    {
        DB::transaction(function () use ($actor, $organization, $reference) {
            $this->organizations()->lockForUpdate()->findOrFail($organization->id);
            $photo = $this->photos($organization)->where('reference', $reference)->firstOrFail(['id']);
            $photo->delete();
            $this->audit->record($actor, 'enterprise.page_photo_removed', $photo, $organization->id);
        });
    }

    public function photo(Organization $organization, string $reference): Response
    {
        $photo = $this->photos($organization)->where('reference', $reference)->firstOrFail(['jpeg']);

        $image = base64_decode($photo->jpeg, true);
        abort_unless($image !== false && $image !== '', 404);

        return response($image, 200, ['Content-Type' => 'image/jpeg']);
    }

    /** @return Builder<EnterprisePagePhoto> */
    private function photos(Organization $organization): Builder
    {
        return EnterprisePagePhoto::query()->where('organization_id', $organization->id);
    }
}
