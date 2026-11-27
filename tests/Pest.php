<?php

use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

require_once __DIR__.'/Support/Catalog.php';
require_once __DIR__.'/Support/Arrivals.php';

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

function tenantMember(string $role = 'lgu_admin', ?Organization $organization = null): OrganizationMembership
{
    $organization ??= Organization::factory()->create();

    return OrganizationMembership::factory()->for($organization)->for(User::factory())->create(['role' => $role, 'lgu_id' => $organization->lgu_id]);
}
function platformMember(): OrganizationMembership
{
    return tenantMember('platform_admin', Organization::factory()->create(['type' => 'platform', 'lgu_id' => null]));
}
