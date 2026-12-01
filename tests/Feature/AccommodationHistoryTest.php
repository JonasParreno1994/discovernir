<?php

use App\Models\AccommodationHistoryBatch;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Services\AccommodationHistory;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;

test('accommodation review lists are ordered by LGU within each reviewer scope', function () {
    $office = tenantMember();
    $lgu = $office->organization->lgu;
    $lgu->update(['name' => 'Z Test LGU', 'independent_admin_status' => false]);
    $region = $lgu->province->region;
    $otherProvince = Province::factory()->for($region)->create();
    $otherLgu = Lgu::factory()->for($otherProvince)->create(['name' => 'A Test LGU']);
    $otherOffice = tenantMember('lgu_admin', Organization::factory()->for($otherLgu)->create());

    foreach ([$otherOffice, $office] as $member) {
        $enterprise = Organization::factory()->for($member->organization->lgu)->create(['type' => 'enterprise']);
        AccommodationHistoryBatch::create([
            'organization_id' => $member->organization_id, 'establishment_id' => $enterprise->id,
            'kind' => 'occupancy', 'status' => 'submitted', 'submitted_by' => $member->user_id,
        ]);
    }

    $url = route('accommodation-history.index', ['status' => 'submitted']);
    catalogActAs(OrganizationMembership::factory()->regionalAdmin($region)->create())->get($url)
        ->assertInertia(fn (Assert $page) => $page->has('batches.data', 2)
            ->where('batches.data.0.organization.lgu.id', $otherLgu->id)
            ->where('batches.data.1.organization.lgu.id', $lgu->id));
    catalogActAs(OrganizationMembership::factory()->provincialAdmin($lgu->province)->create())->get($url)
        ->assertInertia(fn (Assert $page) => $page->has('batches.data', 1)
            ->where('batches.data.0.organization.lgu.id', $lgu->id));
});

test('an LGU uploads monthly occupancy and a provincial reviewer independently verifies it', function () {
    $office = tenantMember();
    $lgu = $office->organization->lgu;
    $lgu->update(['independent_admin_status' => false]);
    $enterprise = Organization::factory()->for($lgu)->create(['type' => 'enterprise']);
    $reviewer = OrganizationMembership::factory()->provincialAdmin($lgu->province)->create();
    $foreignReviewer = OrganizationMembership::factory()->provincialAdmin()->create();
    $makeFile = fn (string $row) => UploadedFile::fake()->createWithContent('occupancy.csv', implode(',', AccommodationHistory::HEADERS['occupancy'])."\n".$row."\n");

    catalogActAs($office)->get(route('accommodation-history.template', 'occupancy'))->assertOk();
    $this->postJson(route('accommodation-history.store'), [
        'establishment_id' => $enterprise->id, 'kind' => 'occupancy',
        'file' => $makeFile('2024-02,301,300,2024-03-02,,Monthly ledger'),
    ])->assertUnprocessable()->assertJsonValidationErrors('file');
    $payload = ['establishment_id' => $enterprise->id, 'kind' => 'occupancy',
        'file' => $makeFile('2024-02,200,300,2024-03-02,2024-03-05,Monthly ledger')];
    $response = $this->post(route('accommodation-history.store'), $payload);
    $batch = AccommodationHistoryBatch::query()->sole();
    $response->assertRedirect(route('accommodation-history.show', $batch));
    $this->assertDatabaseHas('accommodation_history_records', [
        'batch_id' => $batch->id, 'period_end' => '2024-02-29', 'occupied_room_nights' => 200,
        'report_available_on' => '2024-03-02', 'historical_verified_on' => '2024-03-05',
    ]);
    $this->postJson(route('accommodation-history.store'), $payload)->assertUnprocessable();
    $review = ['decision' => 'verified', 'reason' => 'Matched the source ledger.'];
    $this->postJson(route('accommodation-history.review', $batch), $review)->assertForbidden();
    catalogActAs($foreignReviewer)->postJson(route('accommodation-history.review', $batch), $review)->assertNotFound();
    catalogActAs($reviewer)->get(route('accommodation-history.show', $batch))->assertInertia(fn (Assert $page) => $page
        ->where('canReview', true)->where('records.data.0.available_room_nights', 300));
    $this->post(route('accommodation-history.review', $batch), $review)->assertRedirect();
    $this->assertDatabaseHas('accommodation_history_batches', ['id' => $batch->id, 'status' => 'verified', 'reviewed_by' => $reviewer->user_id]);
    expect($batch->refresh()->reviewed_at)->not->toBeNull();
});

test('room inventory keeps effective dates and blocks overlapping records for the same room type', function () {
    $office = tenantMember();
    $enterprise = Organization::factory()->for($office->organization->lgu)->create(['type' => 'enterprise']);
    $foreign = Organization::factory()->create(['type' => 'enterprise']);
    $upload = fn (string $rows) => UploadedFile::fake()->createWithContent('inventory.csv', implode(',', AccommodationHistory::HEADERS['inventory'])."\n".$rows);
    $first = "Family,3,4,2024-01-01,2024-06-30,2024-01-05,,Inventory extract\n";
    $second = "family,4,4,2024-06-30,2024-12-31,2024-07-02,,Inventory extract\n";

    catalogActAs($office)->postJson(route('accommodation-history.store'), ['establishment_id' => $foreign->id, 'kind' => 'inventory', 'file' => $upload($first)])
        ->assertUnprocessable()->assertJsonValidationErrors('establishment_id');
    $this->postJson(route('accommodation-history.store'), ['establishment_id' => $enterprise->id, 'kind' => 'inventory', 'file' => $upload($first.$second)])
        ->assertUnprocessable()->assertJsonValidationErrors('file');
    $this->assertDatabaseCount('accommodation_history_records', 0);
    $this->post(route('accommodation-history.store'), ['establishment_id' => $enterprise->id, 'kind' => 'inventory', 'file' => $upload($first)])->assertRedirect();
    $this->assertDatabaseHas('accommodation_history_records', ['room_type' => 'Family', 'room_count' => 3, 'max_guests_per_room' => 4, 'period_end' => '2024-06-30']);
});
