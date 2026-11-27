<?php

use App\Models\Lgu;
use App\Models\Organization;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

test('platform administrators onboard geography without granting participation to other LGUs', function () {
    $admin = platformMember();
    $lgu = Lgu::factory()->create();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->post(route('admin.organizations.store'), ['name' => 'Synthetic approved office', 'type' => 'lgu', 'lgu_id' => $lgu->id, 'verification_status' => 'verified', 'is_active' => true])->assertRedirect();
    $this->assertDatabaseHas('organizations', ['lgu_id' => $lgu->id, 'verification_status' => 'verified', 'verified_by' => $admin->user_id, 'is_active' => true]);
    $this->assertDatabaseHas('audit_logs', ['action' => 'organization.created', 'actor_id' => $admin->user_id]);
});
test('organization scope is immutable and incompatible membership roles fail validation', function () {
    $admin = platformMember();
    $office = Organization::factory()->create();
    $user = User::factory()->create();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id]);
    $this->patchJson(route('admin.organizations.update', $office), ['name' => $office->name, 'type' => 'platform', 'verification_status' => 'verified', 'is_active' => true])->assertUnprocessable();
    $this->postJson(route('memberships.store', $office), ['email' => $user->email, 'role' => 'platform_admin', 'status' => 'approved'])->assertUnprocessable();
    $this->assertDatabaseMissing('organization_memberships', ['user_id' => $user->id]);
});
test('membership approvals derive geography and produce an audit trail', function () {
    $admin = platformMember();
    $office = Organization::factory()->create();
    $user = User::factory()->create();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->post(route('memberships.store', $office), ['email' => $user->email, 'role' => 'lgu_staff', 'status' => 'approved', 'lgu_id' => 999])->assertRedirect();
    $this->assertDatabaseHas('organization_memberships', ['user_id' => $user->id, 'organization_id' => $office->id, 'lgu_id' => $office->lgu_id, 'approved_by' => $admin->user_id]);
    $this->assertDatabaseHas('audit_logs', ['action' => 'membership.assigned']);
});
test('nested membership binding prevents editing an assignment under another organization', function () {
    $admin = platformMember();
    $a = tenantMember();
    $b = tenantMember();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->patchJson(route('memberships.update', [$a->organization, $b]), ['role' => 'lgu_staff', 'status' => 'suspended'])->assertNotFound();
});
test('duplicate memberships and duplicate LGU offices are rejected', function () {
    $admin = platformMember();
    $member = tenantMember();
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id]);
    $this->postJson(route('memberships.store', $member->organization), ['email' => $member->user->email, 'role' => 'lgu_staff', 'status' => 'approved'])->assertUnprocessable();
    $this->postJson(route('admin.organizations.store'), ['name' => 'Synthetic duplicate', 'type' => 'lgu', 'lgu_id' => $member->organization->lgu_id, 'verification_status' => 'pending', 'is_active' => false])->assertUnprocessable();
});

test('geographic coverage counts remain distinct from verified active participation', function () {
    $admin = platformMember();
    $lgus = Lgu::factory()->count(3)->create();
    Organization::factory()->create(['lgu_id' => $lgus[0]->id]);
    Organization::factory()->create(['lgu_id' => $lgus[1]->id, 'is_active' => false]);
    Organization::factory()->create(['lgu_id' => $lgus[2]->id, 'verification_status' => 'pending']);
    $this->actingAs($admin->user)->withSession(['active_membership_id' => $admin->id])->get(route('admin.geography.index'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('coverage.municipalities', 3)->where('coverage.participating', 1));
});
