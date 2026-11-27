<?php

use App\Models\Organization;
use App\Models\Region;
use Inertia\Testing\AssertableInertia as Assert;

test('active members can read and edit their own organization profile', function () {
    $membership = tenantMember();
    $this->actingAs($membership->user)->withSession(['active_membership_id' => $membership->id]);
    $this->get(route('workspace.organizations.show', $membership->organization))->assertOk()->assertInertia(fn (Assert $page) => $page->component('workspace/organization')->where('organization.id', $membership->organization_id));
    $this->patchJson(route('workspace.organizations.update', $membership->organization), ['contact_phone' => '123'])->assertRedirect();
    $this->assertDatabaseHas('organizations', ['id' => $membership->organization_id, 'contact_phone' => '123']);
});
test('LGU A cannot read or edit LGU B even with a guessed identifier', function () {
    $a = tenantMember();
    $b = tenantMember();
    $this->actingAs($a->user)->withSession(['active_membership_id' => $a->id]);
    $this->getJson(route('workspace.organizations.show', $b->organization))->assertNotFound();
    $this->patchJson(route('workspace.organizations.update', $b->organization), ['contact_phone' => 'stolen'])->assertForbidden();
    $this->assertDatabaseMissing('organizations', ['id' => $b->organization_id, 'contact_phone' => 'stolen']);
});
test('staff cannot update profiles or grant themselves administrative roles', function () {
    $staff = tenantMember('lgu_staff');
    $this->actingAs($staff->user)->withSession(['active_membership_id' => $staff->id]);
    $this->patchJson(route('workspace.organizations.update', $staff->organization), ['contact_phone' => '123'])->assertForbidden();
    $this->postJson(route('memberships.store', $staff->organization), ['email' => $staff->user->email, 'role' => 'lgu_admin', 'status' => 'approved'])->assertForbidden();
    $this->get(route('admin.organizations.index'))->assertForbidden();
});
test('membership switching rejects another account membership and inactive organizations', function () {
    $a = tenantMember();
    $b = tenantMember();
    $this->actingAs($a->user)->postJson(route('workspace.context.store'), ['membership_id' => $b->id])->assertUnprocessable();
    $a->organization->update(['is_active' => false]);
    $this->postJson(route('workspace.context.store'), ['membership_id' => $a->id])->assertNotFound();
});
test('switching requires explicit approved membership and rotates session context', function () {
    $a = tenantMember();
    $other = tenantMember('lgu_admin', Organization::factory()->create());
    $other->update(['user_id' => $a->user_id]);
    $this->actingAs($a->user)->withSession(['active_membership_id' => $a->id]);
    $this->post(route('workspace.context.store'), ['membership_id' => $other->id])->assertRedirect(route('dashboard'))->assertSessionHas('active_membership_id', $other->id);
    $this->getJson(route('workspace.organizations.show', $a->organization))->assertNotFound();
});
test('revoked or unverified organization membership is rechecked on every request', function () {
    $a = tenantMember();
    $this->actingAs($a->user)->withSession(['active_membership_id' => $a->id]);
    $a->update(['status' => 'suspended']);
    $this->getJson(route('workspace.organizations.show', $a->organization))->assertNotFound()->assertSessionMissing('active_membership_id');
    $a->update(['status' => 'approved']);
    $a->organization->update(['verification_status' => 'pending']);
    $this->withSession(['active_membership_id' => $a->id])->patchJson(route('workspace.organizations.update', $a->organization), ['contact_phone' => '123'])->assertForbidden();
});
test('forged scope fields cannot move an organization or grant privileges', function () {
    $a = tenantMember();
    $b = tenantMember();
    $this->actingAs($a->user)->withSession(['active_membership_id' => $a->id])->patchJson(route('workspace.organizations.update', $a->organization), ['lgu_id' => $b->organization->lgu_id, 'role' => 'platform_admin', 'contact_phone' => '123'])->assertUnprocessable();
    expect($a->organization->fresh()->contact_phone)->toBeNull();
});
test('regional analysts have no implicit write authority over LGUs', function () {
    $region = Region::factory()->create();
    $analyst = tenantMember('regional_analyst', Organization::factory()->create(['type' => 'region', 'lgu_id' => null, 'region_id' => $region->id]));
    $office = tenantMember();
    $this->actingAs($analyst->user)->withSession(['active_membership_id' => $analyst->id])->patchJson(route('workspace.organizations.update', $office->organization), ['contact_phone' => '123'])->assertForbidden();
});

test('enterprises in the same geographic LGU remain separate private tenants', function () {
    $a = Organization::factory()->create(['type' => 'enterprise']);
    $b = Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $a->lgu_id]);
    $owner = tenantMember('enterprise_owner', $a);
    $this->actingAs($owner->user)->withSession(['active_membership_id' => $owner->id]);
    $this->getJson(route('workspace.organizations.show', $b))->assertNotFound();
    $this->patchJson(route('workspace.organizations.update', $b), ['contact_phone' => 'forged'])->assertForbidden();
    $this->assertDatabaseMissing('organizations', ['id' => $b->id, 'contact_phone' => 'forged']);
});
