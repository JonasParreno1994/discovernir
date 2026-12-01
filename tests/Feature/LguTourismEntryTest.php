<?php

use App\Models\LguTourismEntry;
use Inertia\Testing\AssertableInertia as Assert;

test('a multi-day festival appears in both months while products have their own list', function () {
    $member = tenantMember();
    catalogActAs($member)->withSession(['tourism_portal' => 'lgu']);

    $this->get(route('lgu-tourism.create', ['month' => '2027-01']))
        ->assertInertia(fn (Assert $page) => $page->component('lgu-tourism/form')->where('tenancy.canManageLguTourism', true)->has('kinds', 4));
    $this->post(route('lgu-tourism.store'), [
        'kind' => 'festival', 'title' => 'Community Festival', 'start_date' => '2027-01-31',
        'end_date' => '2027-02-02', 'start_time' => '17:30', 'end_time' => '12:00',
    ])->assertRedirect(route('lgu-tourism.index', ['month' => '2027-01']));
    $this->post(route('lgu-tourism.store'), [
        'kind' => 'product', 'title' => 'Local Handicrafts', 'location' => 'Municipal Market',
    ])->assertRedirect(route('lgu-tourism.index', ['view' => 'products']));
    $this->assertDatabaseHas('lgu_tourism_entries', ['kind' => 'product', 'start_date' => null]);

    foreach (['2027-01', '2027-02'] as $month) {
        $this->get(route('lgu-tourism.index', ['month' => $month]))->assertInertia(fn (Assert $page) => $page
            ->component('lgu-tourism/index')->where('view', 'calendar')->has('entries.data', 1)
            ->where('entries.data.0.title', 'Community Festival')->where('entries.data.0.start_time', '17:30'));
    }
    $this->get(route('lgu-tourism.index', ['month' => '2027-03']))->assertInertia(fn (Assert $page) => $page->has('entries.data', 0));
    $this->get(route('lgu-tourism.index', ['view' => 'products']))->assertInertia(fn (Assert $page) => $page
        ->where('view', 'products')->has('entries.data', 1)->where('entries.data.0.title', 'Local Handicrafts'));

    $product = LguTourismEntry::query()->where('kind', 'product')->firstOrFail();
    $this->get(route('lgu-tourism.edit', $product))->assertInertia(fn (Assert $page) => $page->where('canDelete', true));
    $this->patch(route('lgu-tourism.update', $product), ['kind' => 'product', 'title' => 'Handwoven Crafts'])
        ->assertRedirect(route('lgu-tourism.index', ['view' => 'products']));
    $this->assertDatabaseHas('lgu_tourism_entries', ['id' => $product->id, 'title' => 'Handwoven Crafts']);
    $this->delete(route('lgu-tourism.destroy', $product))->assertRedirect(route('lgu-tourism.index', ['view' => 'products']));
    $this->assertModelMissing($product);
});

test('calendar entries require valid dates and chronological times', function () {
    catalogActAs(tenantMember());
    $event = ['kind' => 'event', 'title' => 'Heritage Walk'];
    $url = route('lgu-tourism.store');

    $this->postJson($url, $event)->assertUnprocessable()->assertJsonValidationErrors('start_date');
    $this->postJson($url, [...$event, 'start_date' => '2027-06-18', 'end_date' => '2027-06-17'])
        ->assertUnprocessable()->assertJsonValidationErrors('end_date');
    $this->postJson($url, [...$event, 'start_date' => '2027-06-18', 'start_time' => '15:00', 'end_time' => '10:00'])
        ->assertUnprocessable()->assertJsonValidationErrors('end_time');
    $this->assertDatabaseCount('lgu_tourism_entries', 0);
});

test('entry management is limited to the active LGU and staff can edit only their own entries', function () {
    $admin = tenantMember();
    $staff = tenantMember('lgu_staff', $admin->organization);
    $outsider = tenantMember();
    $payload = ['kind' => 'fiesta', 'title' => 'Town Fiesta', 'start_date' => '2027-05-16'];
    $index = route('lgu-tourism.index', ['month' => '2027-05']);

    catalogActAs($staff)->post(route('lgu-tourism.store'), [...$payload, 'organization_id' => $outsider->organization_id]);
    $entry = LguTourismEntry::query()->firstOrFail();
    expect($entry->organization_id)->toBe($staff->organization_id);
    $this->patch(route('lgu-tourism.update', $entry), $payload)->assertRedirect($index);
    $this->deleteJson(route('lgu-tourism.destroy', $entry))->assertForbidden();

    catalogActAs(tenantMember('lgu_staff', $admin->organization))->get($index)
        ->assertInertia(fn (Assert $page) => $page->where('entries.data.0.canEdit', false));
    $this->patchJson(route('lgu-tourism.update', $entry), $payload)->assertForbidden();

    catalogActAs($outsider)->get($index)->assertInertia(fn (Assert $page) => $page->has('entries.data', 0));
    $this->getJson(route('lgu-tourism.edit', $entry))->assertNotFound();
    $this->patchJson(route('lgu-tourism.update', $entry), [])->assertNotFound();
    $this->deleteJson(route('lgu-tourism.destroy', $entry))->assertNotFound();

    catalogActAs(platformMember())->getJson($index)->assertForbidden();
    catalogActAs($admin)->delete(route('lgu-tourism.destroy', $entry))->assertRedirect($index);
    $this->assertModelMissing($entry);
});
