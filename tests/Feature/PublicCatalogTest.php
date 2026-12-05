<?php

use App\Models\CatalogListing;
use App\Models\LguTourismEntry;
use App\Models\Organization;
use App\Services\LguApplications;
use Illuminate\Database\QueryException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('LGU admins manage only their own public address gallery', function () {
    $office = tenantMember();
    $otherOffice = tenantMember();
    $staff = tenantMember('lgu_staff', $office->organization);
    $lgu = $office->organization->lgu;
    $lgu->province->region->update(['psgc_code' => LguApplications::REGION_CODE]);
    $upload = fn () => ['caption' => 'Coastal viewpoint', 'photo' => UploadedFile::fake()->image('coast.jpg')];

    catalogActAs($staff)->post(route('lgu-gallery.store'), $upload())->assertForbidden();
    catalogActAs($office)->post(route('lgu-gallery.store'), $upload())->assertRedirect(route('lgu-gallery.index'));
    $id = DB::table('lgu_gallery_photos')->where('organization_id', $office->organization_id)->value('id');
    $photo = route('lgu-gallery.photo', $id);
    $address = route('tourism.explore', ['lgu' => $lgu->id, 'province' => $lgu->province_id]);

    catalogActAs($otherOffice)->delete(route('lgu-gallery.destroy', $id))->assertNotFound();
    auth()->logout();
    $this->get($address)->assertInertia(fn (Assert $page) => $page->has('photos', 1)
        ->where('photos.0.caption', 'Coastal viewpoint')->missing('photos.0.image'));
    $this->get($photo)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    catalogActAs($office)->delete(route('lgu-gallery.destroy', $id))->assertRedirect();
    $this->get($photo)->assertNotFound();
});

function approvedCatalogFixture(?Organization $organization = null, array $data = []): CatalogListing
{
    $listing = CatalogListing::factory()->create($organization ? ['organization_id' => $organization->id] : []);
    $revision = $listing->latestRevision;
    $revision->update(['status' => 'approved', 'reviewed_at' => now(), 'latitude' => '10.25', 'longitude' => '122.25',
        'registration_reference' => 'PRIVATE synthetic reference', 'review_notes' => 'PRIVATE synthetic reviewer evidence',
        'data' => [...$revision->data, 'latitude' => '10.25', 'longitude' => '122.25', 'publication_consent' => true, ...$data]]);
    $listing->update(['published_revision_id' => $revision->id]);

    return $listing->refresh();
}

test('the address explorer groups public tourism records for the selected municipality', function () {
    $office = tenantMember();
    $lgu = $office->organization->lgu;
    $lgu->update(['name' => 'Hinoba-an']);
    $lgu->province->region->update(['psgc_code' => LguApplications::REGION_CODE]);
    $attraction = approvedCatalogFixture($office->organization);
    approvedCatalogFixture(Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $lgu->id]));
    CatalogListing::factory()->create(['organization_id' => $office->organization_id]);
    $otherOffice = tenantMember();
    approvedCatalogFixture($otherOffice->organization);

    foreach ([
        [$office, 'festival', 'Public Fiesta', true],
        [$office, 'activity', 'Private planning activity', false],
        [$office, 'product', 'Public local crafts', true],
        [$otherOffice, 'event', 'Event in another LGU', true],
    ] as [$member, $kind, $title, $public]) {
        catalogActAs($member)->post(route('lgu-tourism.store'), [
            'kind' => $kind, 'title' => $title, 'is_public' => $public,
            'start_date' => $kind === 'product' ? null : '2027-05-16',
        ])->assertRedirect();
    }
    auth()->logout();

    $this->get(route('tourism.explore'))->assertInertia(fn (Assert $page) => $page->component('tourism/explore')
        ->where('results', null)->where('lgus.0.name', 'Hinoba-an'));

    $url = route('tourism.explore', ['province' => $lgu->province_id, 'lgu' => $lgu->id]);
    $this->get($url)->assertOk()->assertDontSee('Private planning activity')->assertInertia(fn (Assert $page) => $page
        ->where('selectedLgu.name', 'Hinoba-an')->where('selectedProvince', $lgu->province_id)
        ->has('results.attractions.data', 1)->where('results.attractions.data.0.id', $attraction->id)
        ->has('results.enterprises.data', 0)
        ->has('results.activities.data', 1)->where('results.activities.data.0.title', 'Public Fiesta')
        ->missing('results.activities.data.0.created_by')
        ->has('results.products.data', 1)->where('results.products.data.0.title', 'Public local crafts'));

    $event = LguTourismEntry::query()->where('title', 'Public Fiesta')->firstOrFail();
    catalogActAs($office)->patch(route('lgu-tourism.update', $event), [
        'kind' => 'festival', 'title' => 'Public Fiesta', 'start_date' => '2027-05-16', 'is_public' => false,
    ])->assertRedirect();
    auth()->logout();
    $this->get($url)->assertInertia(fn (Assert $page) => $page->has('results.activities.data', 0));
});

test('only an LGU admin can publish and edit public calendar entries', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $payload = ['title' => 'Heritage Walk', 'kind' => 'event', 'start_date' => '2027-05-16'];
    catalogActAs($staff)->postJson(route('lgu-tourism.store'), [...$payload, 'is_public' => true])
        ->assertUnprocessable()->assertJsonValidationErrors('is_public');
    $this->post(route('lgu-tourism.store'), $payload)->assertRedirect();
    $entry = LguTourismEntry::query()->sole();
    expect($entry->is_public)->toBeFalse();

    catalogActAs($admin)->patch(route('lgu-tourism.update', $entry), [...$payload, 'is_public' => true])->assertRedirect();
    catalogActAs($staff)->patchJson(route('lgu-tourism.update', $entry), [...$payload, 'title' => 'Unreviewed change'])
        ->assertForbidden();
    expect($entry->refresh()->title)->toBe('Heritage Walk');
});
test('anonymous APIs expose only public whitelisted fields from approved records', function () {
    $approved = approvedCatalogFixture();
    $draft = CatalogListing::factory()->create();
    $this->getJson(route('public.attractions.index'))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $approved->id)
        ->assertDontSee('PRIVATE')->assertDontSee('registration_reference')->assertDontSee('review_notes')->assertDontSee('media_ids');
    $this->getJson(route('public.attractions.show', $approved->slug))->assertOk()->assertJsonPath('data.verification.status', 'approved');
    $this->getJson(route('public.attractions.show', $draft->slug))->assertNotFound();
    $this->getJson(route('public.enterprises.show', $approved->slug))->assertNotFound();
    $this->get(route('public.attractions.show', 'unknown'))->assertNotFound()->assertHeader('Content-Type', 'application/json');
});
test('catalog search filters geography category kind and published coordinates with pagination bounds', function () {
    $first = approvedCatalogFixture();
    approvedCatalogFixture();
    $category = $first->publishedRevision->category->slug;
    $url = route('public.attractions.index', ['lgu_id' => $first->lgu_id, 'category' => $category, 'bbox' => '122,10,123,11', 'search' => $first->publishedRevision->title]);
    $this->getJson($url)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $first->id);
    $this->getJson(route('public.attractions.index', ['bbox' => '120,8,121,9']))->assertJsonCount(0, 'data');
    $this->getJson(route('public.attractions.index', ['per_page' => 51]))->assertUnprocessable()->assertJsonValidationErrors('per_page');
});

test('the explorer filters approved listings by province and region', function () {
    $first = approvedCatalogFixture();
    approvedCatalogFixture();
    $province = $first->lgu->province;
    $province->region->update(['psgc_code' => LguApplications::REGION_CODE]);

    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->component('welcome')
        ->where('regionId', $province->region_id)->where('provinces.0.id', $province->id)
        ->where('lgus.0.id', $first->lgu_id));
    $this->getJson(route('public.landing'))->assertOk()
        ->assertJsonPath('regionId', $province->region_id)
        ->assertJsonPath('provinces.0.id', $province->id)
        ->assertJsonPath('lgus.0.id', $first->lgu_id)
        ->assertJsonPath('display.content.hero_title', config('landing-page.hero_title'));
    $this->getJson(route('public.attractions.index', ['province_id' => $province->id, 'region_id' => $province->region_id]))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $first->id);
    $this->getJson(route('public.attractions.index', ['province_id' => 'invalid']))->assertUnprocessable();
});

test('destination pages use the public resource and stop serving withdrawn listings', function () {
    $listing = approvedCatalogFixture();
    $draft = CatalogListing::factory()->create();
    $url = route('tourism.destination', $listing->slug);

    $this->get($url)->assertOk()->assertDontSee('PRIVATE')->assertInertia(fn (Assert $page) => $page
        ->component('tourism/destination')->where('destination.title', $listing->publishedRevision->title)
        ->where('display.content.site_name', 'Discover NIR')->missing('destination.review_notes'));
    $this->get(route('tourism.destination', $draft->slug))->assertNotFound();
    $listing->organization->update(['is_active' => false]);
    $this->get($url)->assertNotFound();
});

test('publishing and featuring a new attraction replaces only its LGU landing page selection', function () {
    $admin = tenantMember();
    $otherAdmin = tenantMember();
    $previous = approvedCatalogFixture($admin->organization);
    $elsewhere = approvedCatalogFixture($otherAdmin->organization);

    catalogActAs($otherAdmin)->putJson(route('catalog.feature', $elsewhere), ['featured' => true])->assertRedirect();
    catalogActAs($admin)->putJson(route('catalog.feature', $previous), ['featured' => true])->assertRedirect();
    $payload = catalogPayload(overrides: ['title' => 'New featured synthetic attraction']);
    $this->postJson(route('catalog.store', 'attraction'), [...$payload,
        'publish_now' => true, 'publication_consent' => true, 'feature_on_landing' => true,
    ])->assertRedirect();

    $featured = CatalogListing::query()->where('organization_id', $admin->organization_id)->latest('id')->firstOrFail();
    $this->assertDatabaseHas('lgus', ['id' => $featured->lgu_id, 'featured_attraction_id' => $featured->id]);
    $this->get(route('catalog.show', $featured))->assertInertia(fn (Assert $page) => $page->where('listing.featured', true));
    $featuredUrl = route('public.attractions.index', ['featured' => 1]);
    $this->getJson($featuredUrl)->assertOk()->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $elsewhere->id)->assertJsonPath('data.1.id', $featured->id);
    $this->getJson(route('public.attractions.index', ['lgu_id' => $featured->lgu_id]))
        ->assertOk()->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $previous->id)->assertJsonPath('data.1.id', $featured->id);

    $this->putJson(route('catalog.feature', $previous), ['featured' => false])->assertRedirect();
    $this->assertDatabaseHas('lgus', ['id' => $featured->lgu_id, 'featured_attraction_id' => $featured->id]);
    $this->postJson(route('catalog.withdraw', $featured), ['published_revision_id' => $featured->published_revision_id, 'reason' => 'Synthetic publication withdrawal.'])->assertRedirect();
    $this->assertDatabaseHas('lgus', ['id' => $featured->lgu_id, 'featured_attraction_id' => null]);
    $this->getJson($featuredUrl)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $elsewhere->id);
});

test('staff, external LGU admins and unpublished attractions cannot set a landing page feature', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $published = approvedCatalogFixture($admin->organization);
    $draft = catalogFixture($admin);

    catalogActAs($staff)->putJson(route('catalog.feature', $published), ['featured' => true])->assertForbidden();
    catalogActAs(tenantMember())->putJson(route('catalog.feature', $published), ['featured' => true])->assertForbidden();
    catalogActAs($admin)->putJson(route('catalog.feature', $draft), ['featured' => true])->assertUnprocessable()->assertJsonValidationErrors('featured');

    $this->assertDatabaseHas('lgus', ['id' => $published->lgu_id, 'featured_attraction_id' => null]);
});

test('the interactive map combines filtered approved attractions and businesses with coordinates', function () {
    $attraction = approvedCatalogFixture(data: ['barangay_name' => 'Coastal Village']);
    $business = approvedCatalogFixture(Organization::factory()->create(['type' => 'enterprise']), ['barangay_name' => 'Coastal Village']);
    $unmapped = approvedCatalogFixture(data: ['barangay_name' => 'Coastal Village']);
    $unmapped->publishedRevision->update(['latitude' => null, 'longitude' => null]);
    CatalogListing::factory()->create();

    $this->get(route('tourism.map'))->assertInertia(fn (Assert $page) => $page->component('tourism/map')
        ->where('display.content.site_name', 'Discover NIR'));
    $this->getJson(route('public.places.index'))->assertOk()->assertJsonCount(2, 'data');
    $category = $business->publishedRevision->category->slug;
    $this->getJson(route('public.places.index', ['categories' => [$category], 'search' => 'Coastal Village']))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $business->id)->assertDontSee('PRIVATE');
    $this->getJson(route('public.places.index', ['categories' => [$category, $attraction->publishedRevision->category->slug]]))
        ->assertJsonCount(2, 'data');
    $this->get(route('tourism.business', $business->slug))->assertInertia(fn (Assert $page) => $page
        ->component('tourism/destination')->where('destination.kind', 'enterprise'));
    $this->get(route('tourism.business', $attraction->slug))->assertNotFound();
});

test('invalid and unbounded map boxes return validation errors and valid maps use longitude latitude order', function () {
    $listing = approvedCatalogFixture();
    $this->getJson(route('public.attractions.map'))->assertUnprocessable();
    foreach (['181,0,182,1', '122,10,121,11', '122,91,123,92', 'invalid', '0,0,0,0'] as $bbox) {
        $this->getJson(route('public.attractions.map', ['bbox' => $bbox]))->assertUnprocessable();
    }
    $this->getJson(route('public.attractions.map', ['bbox' => '122,10,123,11']))->assertOk()
        ->assertJsonPath('type', 'FeatureCollection')->assertJsonPath('features.0.geometry.coordinates', [122.25, 10.25])
        ->assertJsonPath('features.0.properties.slug', $listing->slug)->assertJsonPath('truncated', false);
});
test('organization deactivation or loss of verification immediately removes public content', function () {
    $listing = approvedCatalogFixture();
    $listing->organization->update(['is_active' => false]);
    $this->getJson(route('public.attractions.index'))->assertJsonCount(0, 'data');
    $this->getJson(route('public.attractions.show', $listing->slug))->assertNotFound();
    $listing->organization->update(['is_active' => true, 'verification_status' => 'pending']);
    $this->getJson(route('public.attractions.show', $listing->slug))->assertNotFound();
});
test('published taxonomy labels remain stable when reference categories change', function () {
    $listing = approvedCatalogFixture();
    $oldName = $listing->publishedRevision->data['category']['name'];
    $listing->publishedRevision->category->update(['name' => 'Changed reference category', 'is_active' => false]);
    $this->getJson(route('public.attractions.show', $listing->slug))->assertJsonPath('data.category.name', $oldName);
});
test('enterprise APIs expose only approved enterprise listings and enforce no cache retention', function () {
    $org = Organization::factory()->create(['type' => 'enterprise']);
    $listing = approvedCatalogFixture($org);
    $this->getJson(route('public.enterprises.index'))->assertJsonCount(1, 'data')->assertJsonPath('data.0.kind', 'enterprise')->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->getJson(route('public.enterprises.show', $listing->slug))->assertOk()->assertDontSee('PRIVATE');
    $this->getJson(route('public.attractions.index'))->assertJsonCount(0, 'data');
});
test('catalog database constraints enforce coordinate pairs tenant geography and revision ownership', function () {
    $a = CatalogListing::factory()->create();
    $b = CatalogListing::factory()->create();
    expect(fn () => DB::transaction(fn () => $a->latestRevision->update(['latitude' => '100', 'longitude' => '122'])))->toThrow(QueryException::class);
    expect(fn () => DB::transaction(fn () => $a->update(['published_revision_id' => $b->latest_revision_id])))->toThrow(QueryException::class);
    expect(fn () => DB::transaction(fn () => $a->update(['lgu_id' => $b->lgu_id])))->toThrow(QueryException::class);
});
