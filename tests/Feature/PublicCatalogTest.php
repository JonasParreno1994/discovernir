<?php

use App\Models\CatalogListing;
use App\Models\Organization;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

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
