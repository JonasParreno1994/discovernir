<?php

use App\Enums\CatalogKind;
use App\Models\CatalogListing;
use App\Models\Organization;
use Inertia\Testing\AssertableInertia as Assert;

test('LGU Tourism can create and maintain enterprise directory records owned by its office', function () {
    $administrator = tenantMember();
    catalogActAs($administrator)->get(route('catalog.index', 'enterprise'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('catalog/index')->where('kind', 'enterprise'));

    $this->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise', [
        'title' => 'Synthetic LGU managed enterprise',
    ]))->assertRedirect();

    $listing = CatalogListing::query()->sole();
    expect($listing->organization_id)->toBe($administrator->organization_id)
        ->and($listing->lgu_id)->toBe($administrator->organization->lgu_id)
        ->and($listing->kind)->toBe(CatalogKind::Enterprise);
    $this->assertDatabaseHas('audit_logs', ['action' => 'catalog.created', 'organization_id' => $administrator->organization_id]);
});

test('LGU staff can edit only enterprise directory drafts they contributed to', function () {
    $administrator = tenantMember();
    $staff = tenantMember('lgu_staff', $administrator->organization);
    catalogActAs($staff)->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise', [
        'title' => 'Synthetic staff enterprise',
    ]))->assertRedirect();
    $staffListing = CatalogListing::query()->sole();

    catalogActAs($staff)->patch(route('catalog.update', $staffListing), [
        ...catalogPayload('enterprise', ['title' => 'Synthetic staff enterprise revised']),
        ...catalogToken($staffListing),
    ])->assertRedirect();

    $otherStaff = tenantMember('lgu_staff', $administrator->organization);
    catalogActAs($otherStaff)->patchJson(route('catalog.update', $staffListing), [
        ...catalogPayload('enterprise'),
        ...catalogToken($staffListing->refresh()),
    ])->assertForbidden();
});

test('LGU enterprise directory access does not transfer or expose enterprise-owned drafts', function () {
    $office = tenantMember();
    $enterprise = tenantMember('enterprise_owner', Organization::factory()->create([
        'type' => 'enterprise',
        'lgu_id' => $office->organization->lgu_id,
    ]));
    $listing = catalogFixture($enterprise);

    catalogActAs($office)->get(route('catalog.index', 'enterprise'))->assertInertia(fn (Assert $page) => $page->has('listings.data', 0));
    $this->get(route('catalog.show', $listing))->assertNotFound();
    $this->patchJson(route('catalog.update', $listing), [])->assertForbidden();
    expect($listing->fresh()->organization_id)->toBe($enterprise->organization_id);
});

test('LGU-wide duplicate detection covers both office and enterprise ownership', function () {
    $office = tenantMember();
    $enterprise = tenantMember('enterprise_owner', Organization::factory()->create([
        'type' => 'enterprise',
        'lgu_id' => $office->organization->lgu_id,
    ]));
    catalogActAs($enterprise)->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise', [
        'title' => 'Synthetic shared directory name',
    ]))->assertRedirect();

    catalogActAs($office)->postJson(route('catalog.store', 'enterprise'), catalogPayload('enterprise', [
        'title' => 'Synthetic shared directory name',
    ]))->assertUnprocessable()->assertJsonValidationErrors('title');
    expect(CatalogListing::query()->count())->toBe(1);
});

test('LGU enterprise directory remains isolated from another LGU', function () {
    $first = tenantMember();
    $second = tenantMember();
    catalogActAs($first)->post(route('catalog.store', 'enterprise'), catalogPayload('enterprise', [
        'title' => 'Synthetic scoped enterprise',
    ]))->assertRedirect();
    $listing = CatalogListing::query()->sole();

    catalogActAs($second)->get(route('catalog.index', 'enterprise'))->assertInertia(fn (Assert $page) => $page->has('listings.data', 0));
    $this->get(route('catalog.show', $listing))->assertNotFound();
    $this->patchJson(route('catalog.update', $listing), [])->assertForbidden();
});
