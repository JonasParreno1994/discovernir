<?php

use App\Models\Barangay;
use App\Models\CatalogListing;
use App\Models\Organization;
use App\Models\Region;
use Inertia\Testing\AssertableInertia as Assert;

test('LGU A cannot read update submit delete or review LGU B listings', function () {
    $a = tenantMember();
    $b = tenantMember();
    $listing = catalogFixture($b);
    catalogActAs($a)->getJson(route('catalog.show', $listing))->assertNotFound();
    $this->patchJson(route('catalog.update', $listing), [...catalogPayload(), ...catalogToken($listing)])->assertForbidden();
    $this->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertForbidden();
    $this->deleteJson(route('catalog.destroy', $listing), [...catalogToken($listing), 'reason' => 'Forged cross tenant deletion.'])->assertForbidden();
    $this->getJson(route('moderation.show', $listing))->assertNotFound();
    $this->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'verification_confirmed' => true, 'reason' => 'Forged cross tenant approval.'])->assertForbidden();
    $this->get(route('catalog.index', 'attraction'))->assertOk()->assertInertia(fn (Assert $page) => $page->has('listings.data', 0));
    expect($listing->refresh()->deleted_at)->toBeNull()->and($listing->published_revision_id)->toBeNull();
});

test('enterprise organizations in the same LGU cannot read or edit each other', function () {
    $a = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise']));
    $b = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $a->organization->lgu_id]));
    $listing = catalogFixture($b);
    catalogActAs($a)->getJson(route('catalog.show', $listing))->assertNotFound();
    $this->patchJson(route('catalog.update', $listing), [...catalogPayload('enterprise'), ...catalogToken($listing)])->assertForbidden();
    $this->getJson(route('moderation.index'))->assertForbidden();
    $this->getJson(route('catalog.index', 'attraction'))->assertForbidden();
    $this->get(route('catalog.index', 'enterprise'))->assertInertia(fn (Assert $page) => $page->has('listings.data', 0));
});

test('LGU reviewers see only submitted or published enterprises in their own LGU', function () {
    $a = tenantMember();
    $b = tenantMember();
    $ownerA = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $a->organization->lgu_id]));
    $ownerB = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $b->organization->lgu_id]));
    $draft = catalogFixture($ownerA);
    $submitted = catalogFixture($ownerA);
    $foreign = catalogFixture($ownerB);
    catalogActAs($ownerA)->postJson(route('catalog.submit', $submitted), [...catalogToken($submitted), 'publication_consent' => true])->assertRedirect();
    catalogActAs($ownerB)->postJson(route('catalog.submit', $foreign), [...catalogToken($foreign), 'publication_consent' => true])->assertRedirect();
    catalogActAs($a)->get(route('moderation.index'))->assertOk()->assertInertia(fn (Assert $page) => $page->has('listings.data', 1)->where('listings.data.0.id', $submitted->id));
    $this->getJson(route('moderation.show', $draft))->assertNotFound();
    $this->getJson(route('moderation.show', $foreign))->assertNotFound();
    $this->get(route('moderation.show', $submitted))->assertOk()->assertInertia(fn (Assert $page) => $page->where('permissions.review', true));
    $this->patchJson(route('catalog.update', $submitted), [...catalogPayload('enterprise'), ...catalogToken($submitted)])->assertForbidden();
});

test('staff draft only their own records and cannot grant publication or archive rights', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $otherStaff = tenantMember('lgu_staff', $admin->organization);
    $own = catalogFixture($staff);
    $other = catalogFixture($otherStaff);
    catalogActAs($staff)->get(route('catalog.index', 'attraction'))->assertInertia(fn (Assert $page) => $page
        ->where('listings.data.0.id', $other->id)->where('listings.data.0.actions', ['edit' => false, 'delete' => false])
        ->where('listings.data.1.id', $own->id)->where('listings.data.1.actions', ['edit' => true, 'delete' => false]));
    catalogActAs($staff)->patchJson(route('catalog.update', $own), [...catalogPayload(), ...catalogToken($own)])->assertRedirect();
    $this->get(route('catalog.show', $other))->assertOk();
    $this->patchJson(route('catalog.update', $other), [...catalogPayload(), ...catalogToken($other)])->assertForbidden();
    $this->deleteJson(route('catalog.destroy', $own), [...catalogToken($own), 'reason' => 'Staff tries to archive own record.'])->assertForbidden();
    $this->postJson(route('catalog.review', $own), [...catalogToken($own), 'decision' => 'approve', 'verification_confirmed' => true, 'reason' => 'Staff tries to publish own record.'])->assertForbidden();
    catalogActAs($admin)->get(route('catalog.index', 'attraction'))->assertInertia(fn (Assert $page) => $page
        ->where('listings.data.0.actions', ['edit' => true, 'delete' => true]));
});

test('scope role status slug and publication fields cannot be forged', function (string $field, mixed $value) {
    catalogActAs(tenantMember())->postJson(route('catalog.store', 'attraction'), [...catalogPayload(), $field => $value])->assertUnprocessable()->assertJsonValidationErrors($field);
    expect(CatalogListing::query()->count())->toBe(0);
})->with([['organization_id', 999], ['lgu_id', 999], ['kind', 'enterprise'], ['status', 'approved'], ['slug', 'forged'], ['published_revision_id', 999], ['media_ids', [999]], ['reviewed_by', 999]]);

test('barangays from another LGU are rejected without moving the listing scope', function () {
    $member = tenantMember();
    $barangay = Barangay::factory()->create();
    catalogActAs($member)->postJson(route('catalog.store', 'attraction'), catalogPayload(overrides: ['barangay_id' => $barangay->id]))->assertUnprocessable()->assertJsonValidationErrors('barangay_id');
});

test('platform and regional roles have no implicit catalog operational access', function () {
    $office = tenantMember();
    $listing = catalogFixture($office);
    foreach ([platformMember(), tenantMember('regional_analyst', Organization::factory()->create(['type' => 'region', 'lgu_id' => null, 'region_id' => Region::factory()]))] as $member) {
        catalogActAs($member)->getJson(route('catalog.index', 'attraction'))->assertForbidden();
        $this->getJson(route('catalog.show', $listing))->assertNotFound();
        $this->getJson(route('moderation.index'))->assertForbidden();
        $this->patchJson(route('catalog.update', $listing), [...catalogPayload(), ...catalogToken($listing)])->assertForbidden();
    }
});

test('guests unverified users and revoked memberships cannot enter catalogs', function () {
    $this->get(route('catalog.index', 'attraction'))->assertRedirect(route('login'));
    $member = tenantMember();
    $member->user->forceFill(['email_verified_at' => null])->save();
    catalogActAs($member)->get(route('catalog.index', 'attraction'))->assertRedirect(route('verification.notice'));
    $member->user->forceFill(['email_verified_at' => now()])->save();
    $member->update(['status' => 'suspended']);
    catalogActAs($member)->getJson(route('catalog.index', 'attraction'))->assertForbidden()->assertSessionMissing('active_membership_id');
});

test('approved LGU administrators can create catalog drafts with password authentication', function () {
    $member = tenantMember();
    catalogActAs($member)->get(route('catalog.index', 'attraction'))->assertOk();
    $this->post(route('catalog.store', 'attraction'), catalogPayload())->assertRedirect();
    $this->assertDatabaseHas('catalog_listings', ['organization_id' => $member->organization_id, 'lgu_id' => $member->lgu_id, 'kind' => 'attraction']);
});
