<?php

use App\Models\AuditLog;
use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Services\Audit;
use Inertia\Testing\AssertableInertia as Assert;

test('LGU catalog CRUD records source hours decimal fees and audit history', function () {
    $member = tenantMember();
    catalogActAs($member)->get(route('catalog.create', 'attraction'))->assertOk()->assertInertia(fn (Assert $page) => $page->component('catalog/create'));
    $payload = catalogPayload();
    $this->postJson(route('catalog.store', 'attraction'), $payload)->assertRedirect();
    $listing = CatalogListing::query()->firstOrFail();
    expect($listing->organization_id)->toBe($member->organization_id)
        ->and($listing->lgu_id)->toBe($member->organization->lgu_id)
        ->and($listing->latestRevision->data['rates'][0]['amount'])->toBe('25.50')
        ->and($listing->published_revision_id)->toBeNull();
    $this->get(route('catalog.show', $listing))->assertOk()->assertInertia(fn (Assert $page) => $page->component('catalog/show')->where('revision.title', $payload['title']));
    $this->patchJson(route('catalog.update', $listing), [...$payload, ...catalogToken($listing), 'description' => 'Updated synthetic catalog description for this isolated test.'])->assertRedirect();
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.draft_saved', 'subject_id' => $listing->id]);
    $this->deleteJson(route('catalog.destroy', $listing), [...catalogToken($listing), 'reason' => 'Synthetic record removed after checking.'])->assertRedirect();
    $this->assertSoftDeleted('catalog_listings', ['id' => $listing->id]);
    expect($listing->revisions()->count())->toBe(1);
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.deleted', 'subject_id' => $listing->id]);
});

test('the attraction map follows the active LGU on create and edit', function () {
    $province = Province::factory()->create(['name' => 'Negros Occidental']);
    $hinobaan = Lgu::factory()->for($province)->create(['psgc_code' => '1804512000', 'name' => 'Hinoba-an']);
    $bago = Lgu::factory()->for($province)->create(['psgc_code' => '1804502000', 'name' => 'City of Bago']);
    $primary = tenantMember(organization: Organization::factory()->for($hinobaan)->create());
    $secondary = OrganizationMembership::factory()->for($primary->user)->for(Organization::factory()->for($bago))->create(['lgu_id' => $bago->id]);

    catalogActAs($primary)->get(route('catalog.create', 'attraction'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('locationLgu.name', 'Hinoba-an')
            ->where('locationLgu.province', 'Negros Occidental')->where('locationLgu.boundary.type', 'MultiPolygon'));

    $this->postJson(route('catalog.store', 'attraction'), catalogPayload(overrides: [
        'latitude' => '9.5980000', 'longitude' => '122.5050000', 'location_accuracy' => 'approximate',
    ]))->assertRedirect();
    $listing = CatalogListing::query()->firstOrFail();
    $this->get(route('catalog.show', $listing))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('locationLgu.name', 'Hinoba-an')
            ->where('revision.latitude', '9.5980000')->where('revision.longitude', '122.5050000')
            ->where('revision.data.location_accuracy', 'approximate'));

    catalogActAs($secondary)->get(route('catalog.create', 'attraction'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('locationLgu.name', 'City of Bago')
            ->where('locationLgu.boundary.type', 'Polygon'));
});

test('submitted revisions lock edits and cannot be approved by their author or submitter', function () {
    $admin = tenantMember();
    $listing = catalogFixture($admin);
    catalogActAs($admin)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    $this->patchJson(route('catalog.update', $listing), [...catalogPayload(), ...catalogToken($listing)])->assertUnprocessable()->assertJsonValidationErrors('revision_id');
    $this->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Synthetic verification evidence.', 'verification_confirmed' => true])->assertForbidden();
    expect($listing->refresh()->published_revision_id)->toBeNull();
});

test('staff must submit for review and an LGU admin can publish only in their own office', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $listing = catalogFixture($staff);
    $payload = [...catalogToken($listing), 'publication_consent' => true, 'publish_now' => true];

    catalogActAs($staff)->postJson(route('catalog.store', 'attraction'), [...catalogPayload(), 'publish_now' => true, 'publication_consent' => true])->assertForbidden();
    $this->postJson(route('catalog.submit', $listing), $payload)->assertForbidden();
    catalogActAs(tenantMember())->postJson(route('catalog.submit', $listing), $payload)->assertForbidden();
    catalogActAs($staff)->postJson(route('catalog.submit', $listing), [...$payload, 'publish_now' => false])->assertRedirect();
    catalogActAs($admin)->postJson(route('catalog.submit', $listing), [...$payload, ...catalogToken($listing)])->assertForbidden();
    $this->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Synthetic verification evidence.', 'verification_confirmed' => true])->assertRedirect();

    $own = catalogFixture($admin);
    $this->postJson(route('catalog.submit', $own), [...catalogToken($own), 'publication_consent' => true, 'publish_now' => true])->assertRedirect();
    expect($own->refresh()->published_revision_id)->toBe($own->latest_revision_id);
});

test('enterprise edits preserve approved content until a different LGU reviewer approves', function () {
    $office = tenantMember();
    $owner = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $office->organization->lgu_id]));
    $listing = catalogFixture($owner);
    catalogPublish($listing, $owner, $office);
    $approved = $listing->refresh()->published_revision_id;
    $oldDescription = $listing->publishedRevision->data['description'];
    catalogActAs($owner)->patchJson(route('catalog.update', $listing), [...catalogPayload('enterprise'), ...catalogToken($listing), 'description' => 'Private pending enterprise edits that must not leak.'])->assertRedirect();
    expect($listing->refresh()->latest_revision_id)->not->toBe($approved)->and($listing->published_revision_id)->toBe($approved);
    $this->getJson(route('public.enterprises.show', $listing->slug))->assertOk()->assertJsonPath('data.description', $oldDescription)->assertDontSee('Private pending enterprise edits');
    catalogActAs($office)->get(route('moderation.show', $listing))->assertOk()->assertInertia(fn (Assert $page) => $page->where('revision.id', $approved)->where('revision.data.description', $oldDescription));
    catalogActAs($owner)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    catalogActAs($office)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'reject', 'reason' => 'Synthetic registration evidence requires correction.'])->assertRedirect();
    expect($listing->refresh()->published_revision_id)->toBe($approved)->and($listing->latestRevision->status->value)->toBe('rejected');
    catalogActAs($owner)->patchJson(route('catalog.update', $listing), [...catalogPayload('enterprise'), ...catalogToken($listing)])->assertRedirect();
    catalogPublish($listing, $owner, $office);
    expect($listing->refresh()->published_revision_id)->toBe($listing->latest_revision_id)->not->toBe($approved);
});

test('withdrawal hides approved data immediately and requires a new review for republication', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $listing = catalogFixture($author);
    catalogPublish($listing, $author, $reviewer);
    catalogActAs($reviewer)->postJson(route('catalog.withdraw', $listing), ['published_revision_id' => $listing->refresh()->published_revision_id, 'reason' => 'Synthetic withdrawal pending a safety review.'])->assertRedirect();
    $this->getJson(route('public.attractions.show', $listing->slug))->assertNotFound();
    catalogActAs($author)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertUnprocessable();
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.withdrawn', 'subject_id' => $listing->id]);
});

test('stale edit and submission tokens cannot overwrite newer changes', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    $token = catalogToken($listing);
    $payload = catalogPayload();
    catalogActAs($member)->patchJson(route('catalog.update', $listing), [...$payload, ...$token])->assertRedirect();
    $this->patchJson(route('catalog.update', $listing), [...$payload, ...$token, 'title' => 'Stale synthetic overwrite'])->assertUnprocessable()->assertJsonValidationErrors('revision_id');
    $this->postJson(route('catalog.submit', $listing), [...$token, 'publication_consent' => true])->assertUnprocessable();
    expect($listing->refresh()->latestRevision->title)->toBe($payload['title']);
});

test('duplicate names are normalized within an LGU but allowed in another LGU', function () {
    $a = tenantMember();
    $payload = catalogPayload(overrides: ['title' => 'Synthetic   Shared Name']);
    catalogActAs($a)->postJson(route('catalog.store', 'attraction'), $payload)->assertRedirect();
    $this->postJson(route('catalog.store', 'attraction'), [...$payload, 'title' => '  SYNTHETIC shared name  '])->assertUnprocessable()->assertJsonValidationErrors('title');
    catalogActAs(tenantMember())->postJson(route('catalog.store', 'attraction'), $payload)->assertRedirect();
    expect(CatalogListing::query()->count())->toBe(2);
});

test('invalid coordinates hours rates categories sources and closure reasons reject the entire write', function (array $invalid, string $field) {
    catalogActAs(tenantMember())->postJson(route('catalog.store', 'attraction'), [...catalogPayload(), ...$invalid])->assertUnprocessable()->assertJsonValidationErrors($field);
    expect(CatalogListing::query()->count())->toBe(0);
})->with([
    [['latitude' => '91'], 'latitude'], [['longitude' => null], 'longitude'],
    [['location_accuracy' => 'invented'], 'location_accuracy'],
    [['hours' => [['day' => 1, 'opens' => '18:00', 'closes' => '08:00']]], 'hours.0.closes'],
    [['hours' => [['day' => 1, 'opens' => '08:00', 'closes' => '17:00'], ['day' => 1, 'opens' => '09:00', 'closes' => '12:00']]], 'hours.0.day'],
    [['rates' => [['label' => 'Fee', 'amount' => '-1', 'currency' => 'PHP', 'effective_from' => '2026-01-01']]], 'rates.0.amount'],
    [['rates' => [['label' => 'Fee', 'amount' => '12.50', 'currency' => 'PHP', 'effective_from' => '2026-02-01', 'effective_until' => '2026-01-01']]], 'rates.0.effective_until'],
    [['website' => 'javascript:alert(1)'], 'website'], [['operating_status' => 'temporarily_closed'], 'closure_reason'],
    [['source_date' => '2999-01-01'], 'source_date'], [['source_name' => ''], 'source_name'], [['category_id' => 99999], 'category_id'],
]);

test('inactive and wrong-kind categories and missing enterprise registration cannot be submitted', function () {
    $member = tenantMember();
    $inactive = CatalogCategory::factory()->create(['is_active' => false]);
    catalogActAs($member)->postJson(route('catalog.store', 'attraction'), catalogPayload(overrides: ['category_id' => $inactive->id]))->assertUnprocessable();
    $enterpriseCategory = CatalogCategory::factory()->create(['kind' => 'enterprise']);
    $this->postJson(route('catalog.store', 'attraction'), catalogPayload(overrides: ['category_id' => $enterpriseCategory->id]))->assertUnprocessable();
    $owner = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise']));
    catalogActAs($owner)->postJson(route('catalog.store', 'enterprise'), catalogPayload('enterprise', ['registration_reference' => null]))->assertUnprocessable()->assertJsonValidationErrors('registration_reference');
});

test('publication consent and recorded review evidence are required', function () {
    $admin = tenantMember();
    $author = tenantMember('lgu_staff', $admin->organization);
    $listing = catalogFixture($author);
    catalogActAs($author)->postJson(route('catalog.submit', $listing), catalogToken($listing))->assertUnprocessable()->assertJsonValidationErrors('publication_consent');
    $this->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    catalogActAs($admin)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Verified source.'])->assertUnprocessable()->assertJsonValidationErrors('verification_confirmed');
});

test('platform category management preserves published taxonomy snapshots', function () {
    catalogActAs(tenantMember())->postJson(route('catalog-categories.store'), ['kind' => 'attraction', 'name' => 'Synthetic', 'slug' => 'synthetic', 'is_active' => true])->assertForbidden();
    catalogActAs(platformMember())->postJson(route('catalog-categories.store'), ['kind' => 'attraction', 'name' => 'Synthetic category', 'slug' => 'synthetic', 'is_active' => true])->assertRedirect();
    $category = CatalogCategory::query()->firstOrFail();
    $this->patchJson(route('catalog-categories.update', $category), ['name' => 'Synthetic renamed', 'is_active' => false])->assertRedirect();
    $this->patchJson(route('catalog-categories.update', $category), ['name' => 'Synthetic', 'is_active' => true, 'kind' => 'enterprise'])->assertUnprocessable();
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.category_updated', 'subject_id' => $category->id]);
});

test('catalog writes and revision creation roll back when auditing fails', function () {
    $member = tenantMember();
    $payload = catalogPayload();
    catalogActAs($member);
    $this->mock(Audit::class)->shouldReceive('record')->once()->andThrow(new RuntimeException('Synthetic audit failure'));
    $this->withoutExceptionHandling();
    expect(fn () => $this->postJson(route('catalog.store', 'attraction'), $payload))->toThrow(RuntimeException::class);
    expect(CatalogListing::query()->count())->toBe(0)->and(AuditLog::query()->where('action', 'catalog.created')->count())->toBe(0);
});
