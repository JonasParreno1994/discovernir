<?php

use App\Models\CatalogCategory;
use App\Models\CatalogListing;
use App\Models\OrganizationMembership;
use Illuminate\Support\Str;
use Tests\TestCase;

/** @return array<string,mixed> */
function catalogPayload(string $kind = 'attraction', array $overrides = []): array
{
    $category = CatalogCategory::factory()->create(['kind' => $kind]);

    return [...['title' => 'Synthetic listing '.Str::uuid(), 'category_id' => $category->id,
        'description' => 'A synthetic description used only in the isolated test database.', 'address' => 'Synthetic test address',
        'latitude' => '10.1234567', 'longitude' => '122.1234567', 'location_accuracy' => 'gps', 'operating_status' => 'open',
        'facilities' => ['Synthetic facility'], 'services' => [], 'hours' => [['day' => 1, 'opens' => '08:00', 'closes' => '17:00']],
        'rates' => [['label' => 'Synthetic fee', 'amount' => '25.50', 'currency' => 'PHP', 'effective_from' => now()->toDateString()]],
        'source_name' => 'Synthetic fixture source', 'source_date' => now()->toDateString()],
        ...($kind === 'enterprise' ? ['registration_reference' => 'Synthetic private registration reference'] : []), ...$overrides];
}
function catalogActAs(OrganizationMembership $member): TestCase
{
    return test()->actingAs($member->user)->withSession(['active_membership_id' => $member->id]);
}
/** @return array<string,int> */
function catalogToken(CatalogListing $listing): array
{
    $listing->refresh()->load('latestRevision');

    return ['revision_id' => $listing->latest_revision_id, 'lock_version' => $listing->latestRevision->lock_version];
}
function catalogFixture(OrganizationMembership $member): CatalogListing
{
    $listing = CatalogListing::factory()->create(['organization_id' => $member->organization_id]);
    $listing->latestRevision->update(['created_by' => $member->user_id]);

    return $listing->refresh();
}
function catalogPublish(CatalogListing $listing, OrganizationMembership $author, OrganizationMembership $reviewer): void
{
    catalogActAs($author)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve',
        'verification_confirmed' => true, 'reason' => 'Synthetic evidence verified for this test.'])->assertRedirect();
}
