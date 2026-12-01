<?php

use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Models\Organization;
use App\Services\Audit;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;

beforeEach(fn () => Storage::fake('catalog'));

test('oversized upload bodies render the safe Inertia error page', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    catalogActAs($member)->withServerVariables(['CONTENT_LENGTH' => 100 * 1024 * 1024])
        ->post(route('catalog.media.store', $listing), catalogToken($listing))
        ->assertStatus(413)
        ->assertInertia(fn (AssertableInertia $page) => $page->component('errors/status')->where('status', 413));
});
function catalogPhotoData(): array
{
    return ['photo' => UploadedFile::fake()->image('unsafe-client-name.png', 300, 200), 'alt_text' => 'Synthetic landscape',
        'credit' => 'Synthetic rights holder', 'license' => 'owned', 'rights_confirmed' => true];
}

test('an LGU admin can create and publish an attraction with a gallery in one request', function () {
    $admin = tenantMember();
    $payload = catalogPayload(overrides: [
        'publish_now' => '1', 'publication_consent' => '1',
        'photos' => [['photo' => catalogPhotoData()['photo']], [...catalogPhotoData(), 'alt_text' => 'Synthetic trail entrance']],
    ]);
    // Inertia leaves out empty arrays on multipart requests.
    $payload = Arr::except($payload, ['facilities', 'services', 'hours', 'rates']);

    catalogActAs($admin)->post(route('catalog.store', 'attraction'), $payload)->assertSessionHasNoErrors()->assertRedirect();
    $listing = CatalogListing::query()->firstOrFail();

    expect($listing->published_revision_id)->toBe($listing->latest_revision_id)
        ->and($listing->publishedRevision->reviewed_by)->toBeNull()
        ->and($listing->publishedRevision->data)->not->toHaveKey('photos');
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.published', 'subject_id' => $listing->id]);
    $this->assertDatabaseHas('catalog_media', ['listing_id' => $listing->id, 'alt_text' => $payload['title'], 'credit' => '', 'license' => '']);
    $this->getJson(route('public.attractions.show', $listing->slug))->assertOk()->assertJsonCount(2, 'data.photos');
    $photoId = $listing->publishedRevision->data['media_ids'][0];
    $thumbnail = route('catalog.media.show', $photoId, absolute: false);
    $this->get(route('catalog.index', 'attraction'))->assertInertia(fn (AssertableInertia $page) => $page
        ->where('listings.data.0.thumbnail', ['url' => $thumbnail, 'alt_text' => $payload['title']])
        ->missing('listings.data.0.media'));
    $this->get($thumbnail)->assertOk();
    expect(Storage::disk('catalog')->allFiles())->toHaveCount(2);
});

test('an attraction draft accepts a photo with blank optional details', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    catalogActAs($member)->post(route('catalog.media.store', $listing), [
        ...catalogToken($listing), 'photo' => catalogPhotoData()['photo'],
        'alt_text' => '', 'credit' => '', 'license' => '', 'source_url' => '',
    ])->assertSessionHasNoErrors()->assertRedirect();

    $this->assertDatabaseHas('catalog_media', ['listing_id' => $listing->id, 'alt_text' => $listing->latestRevision->title,
        'credit' => '', 'license' => '', 'source_url' => null]);
});

test('a photo without required attribution prevents creating the attraction', function () {
    $payload = catalogPayload(overrides: [
        'photos' => [catalogPhotoData(), [...catalogPhotoData(), 'license' => 'CC-BY-4.0', 'credit' => '']],
    ]);

    catalogActAs(tenantMember())->post(route('catalog.store', 'attraction'), $payload)
        ->assertSessionHasErrors(['photos.1.credit', 'photos.1.source_url']);

    expect(CatalogListing::query()->count())->toBe(0)->and(Storage::disk('catalog')->allFiles())->toBe([]);
});

test('failed publication rolls back the new attraction and removes its uploaded photos', function () {
    $admin = tenantMember();
    $payload = catalogPayload(overrides: [
        'publish_now' => true, 'publication_consent' => true,
        'photos' => [catalogPhotoData(), catalogPhotoData()],
    ]);
    $audit = $this->mock(Audit::class);
    $audit->shouldReceive('record')->withArgs(fn ($actor, $action) => $action !== 'catalog.published')->times(3);
    $audit->shouldReceive('record')->withArgs(fn ($actor, $action) => $action === 'catalog.published')->once()
        ->andThrow(new RuntimeException('Synthetic publication audit failure'));

    catalogActAs($admin)->withoutExceptionHandling();
    expect(fn () => $this->post(route('catalog.store', 'attraction'), $payload))->toThrow(RuntimeException::class, 'Synthetic publication audit failure');
    expect(CatalogListing::query()->count())->toBe(0)
        ->and(CatalogMedia::query()->count())->toBe(0)
        ->and(Storage::disk('catalog')->allFiles())->toBe([]);
});

test('photos are reencoded privately with generated names and published only with approval', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $listing = catalogFixture($author);
    catalogActAs($author)->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)])->assertRedirect();
    $photo = CatalogMedia::query()->firstOrFail();
    Storage::disk('catalog')->assertExists($photo->path);
    expect($photo->path)->not->toContain('unsafe-client-name')->toEndWith('.jpg');
    expect(getimagesizefromstring(Storage::disk('catalog')->get($photo->path))['mime'])->toBe('image/jpeg');
    $this->get(route('catalog.media.show', $photo))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->getJson(route('public.media.show', $photo))->assertNotFound();
    catalogPublish($listing, $author, $reviewer);
    $this->get(route('public.media.show', $photo))->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->getJson(route('public.attractions.show', $listing->slug))->assertOk()->assertJsonCount(1, 'data.photos')->assertDontSee($photo->path);
    catalogActAs($reviewer)->postJson(route('catalog.withdraw', $listing), ['published_revision_id' => $listing->refresh()->published_revision_id, 'reason' => 'Synthetic photo publication withdrawal.'])->assertRedirect();
    $this->getJson(route('public.media.show', $photo))->assertNotFound();
});

test('uploads reject executable disguised SVG invalid dimensions oversized and unlicensed photos', function (string $case) {
    $member = in_array($case, ['rights', 'credit'], true)
        ? tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise']))
        : tenantMember();
    $listing = catalogFixture($member);
    $data = catalogPhotoData();
    $data = match ($case) {
        'svg' => [...$data, 'photo' => UploadedFile::fake()->createWithContent('unsafe.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
        'disguised' => [...$data, 'photo' => UploadedFile::fake()->createWithContent('image.jpg', '<?php echo "unsafe";')],
        'extension' => [...$data, 'photo' => UploadedFile::fake()->image('photo.php', 200, 200)],
        'size' => [...$data, 'photo' => UploadedFile::fake()->image('huge.jpg', 200, 200)->size(5121)],
        'dimensions' => [...$data, 'photo' => UploadedFile::fake()->image('small.jpg', 20, 20)],
        'rights' => [...$data, 'rights_confirmed' => false],
        'credit' => [...$data, 'credit' => ''],
        'source' => [...$data, 'license' => 'CC-BY-4.0', 'source_url' => ''],
    };
    catalogActAs($member)->postJson(route('catalog.media.store', $listing), [...$data, ...catalogToken($listing)])->assertUnprocessable();
    expect(CatalogMedia::query()->count())->toBe(0)->and(Storage::disk('catalog')->allFiles())->toBe([]);
})->with(['svg', 'disguised', 'extension', 'size', 'dimensions', 'rights', 'credit', 'source']);

test('cross tenant uploads downloads and nested photo deletes are denied', function () {
    $a = tenantMember();
    $b = tenantMember();
    $listing = catalogFixture($b);
    catalogActAs($b)->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)])->assertRedirect();
    $photo = CatalogMedia::query()->firstOrFail();
    catalogActAs($a)->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)])->assertForbidden();
    $this->getJson(route('catalog.media.show', $photo))->assertForbidden();
    $own = catalogFixture($a);
    $this->deleteJson(route('catalog.media.destroy', ['listing' => $own, 'media' => $photo]), catalogToken($own))->assertNotFound();
    Storage::disk('catalog')->assertExists($photo->path);
});

test('new draft photo removal preserves photos on the currently approved snapshot', function () {
    $office = tenantMember();
    $owner = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $office->organization->lgu_id]));
    $listing = catalogFixture($owner);
    catalogActAs($owner)->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)])->assertRedirect();
    $photo = CatalogMedia::query()->firstOrFail();
    catalogPublish($listing, $owner, $office);
    catalogActAs($owner)->patchJson(route('catalog.update', $listing), [...catalogPayload('enterprise'), ...catalogToken($listing)])->assertRedirect();
    $this->deleteJson(route('catalog.media.destroy', ['listing' => $listing, 'media' => $photo]), catalogToken($listing))->assertRedirect();
    expect($listing->refresh()->latestRevision->data['media_ids'])->toBe([]);
    $this->get(route('public.media.show', $photo))->assertOk();
    $this->getJson(route('public.enterprises.show', $listing->slug))->assertJsonCount(1, 'data.photos');
});

test('removing an unused draft photo cleans up its file', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    catalogActAs($member)->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)])->assertRedirect();
    $photo = CatalogMedia::query()->firstOrFail();
    $this->deleteJson(route('catalog.media.destroy', ['listing' => $listing, 'media' => $photo]), catalogToken($listing))->assertRedirect();
    $this->assertDatabaseMissing('catalog_media', ['id' => $photo->id]);
    Storage::disk('catalog')->assertMissing($photo->path);
});

test('archiving unpublishes content and removes all stored photos while retaining audit history', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    catalogActAs($member)->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)])->assertRedirect();
    $photo = CatalogMedia::query()->firstOrFail();
    $this->deleteJson(route('catalog.destroy', $listing), [...catalogToken($listing), 'reason' => 'Synthetic archive cleanup requested.'])->assertRedirect();
    Storage::disk('catalog')->assertMissing($photo->path);
    $this->getJson(route('catalog.media.show', $photo))->assertNotFound();
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.deleted', 'subject_id' => $listing->id]);
});

test('audit failure rolls back photo metadata and compensates the stored file', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    catalogActAs($member);
    $this->mock(Audit::class)->shouldReceive('record')->once()->andThrow(new RuntimeException('Synthetic audit failure'));
    $this->withoutExceptionHandling();
    expect(fn () => $this->postJson(route('catalog.media.store', $listing), [...catalogPhotoData(), ...catalogToken($listing)]))->toThrow(RuntimeException::class);
    expect(CatalogMedia::query()->count())->toBe(0)->and(Storage::disk('catalog')->allFiles())->toBe([]);
});
