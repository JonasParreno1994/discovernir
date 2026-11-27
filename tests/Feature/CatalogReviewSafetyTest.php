<?php

use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

test('a reviewer who edited the draft cannot approve it after someone else submits', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $listing = catalogFixture($author);
    catalogActAs($reviewer)->patchJson(route('catalog.update', $listing), [...catalogPayload(), ...catalogToken($listing)])->assertRedirect();
    catalogActAs($author)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'verification_confirmed' => true, 'reason' => 'Synthetic edited draft self approval attempt.'])->assertForbidden();
});

test('stale review decisions and repeated approval cannot replace the approved revision', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $listing = catalogFixture($author);
    catalogActAs($author)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();
    $token = catalogToken($listing);
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...$token, 'lock_version' => 999, 'decision' => 'approve', 'verification_confirmed' => true, 'reason' => 'Synthetic stale approval attempt.'])->assertUnprocessable()->assertJsonValidationErrors('revision_id');
    $decision = [...$token, 'decision' => 'approve', 'verification_confirmed' => true, 'reason' => 'Synthetic evidence checked by independent reviewer.'];
    $this->postJson(route('catalog.review', $listing), $decision)->assertRedirect();
    $this->postJson(route('catalog.review', $listing), $decision)->assertForbidden();
    expect($listing->refresh()->published_revision_id)->toBe($token['revision_id']);
    $this->assertDatabaseCount('catalog_revisions', 1);
    expect(DB::table('audit_logs')->where('action', 'catalog.approved')->where('subject_id', $listing->id)->count())->toBe(1);
});

test('old published titles stay reserved while renamed drafts await review', function () {
    $reviewer = tenantMember();
    $author = tenantMember('lgu_staff', $reviewer->organization);
    $payload = catalogPayload(overrides: ['title' => 'Synthetic original published name']);
    catalogActAs($author)->postJson(route('catalog.store', 'attraction'), $payload)->assertRedirect();
    $listing = CatalogListing::query()->firstOrFail();
    catalogPublish($listing, $author, $reviewer);
    catalogActAs($author)->patchJson(route('catalog.update', $listing), [...$payload, ...catalogToken($listing), 'title' => 'Synthetic new pending name'])->assertRedirect();
    $this->postJson(route('catalog.store', 'attraction'), $payload)->assertUnprocessable()->assertJsonValidationErrors('title');
});

test('Unicode normalized names prevent duplicates without overflowing identifiers', function () {
    $member = tenantMember();
    $payload = catalogPayload(overrides: ['title' => 'Synthetic Shared Name']);
    catalogActAs($member)->postJson(route('catalog.store', 'attraction'), $payload)->assertRedirect();
    $this->postJson(route('catalog.store', 'attraction'), [...$payload, 'title' => "\u{00A0}SYNTHETIC\u{00A0}Shared Name\u{00A0}"])->assertUnprocessable()->assertJsonValidationErrors('title');
    $this->postJson(route('catalog.store', 'attraction'), [...$payload, 'title' => str_repeat("\u{FDFA}", 180)])->assertRedirect();
});

test('GD reencoding strips embedded photo metadata and the draft photo count is capped', function () {
    Storage::fake('catalog');
    $member = tenantMember();
    $listing = catalogFixture($member);
    $jpeg = UploadedFile::fake()->image('input.jpg', 200, 200)->getContent();
    $marker = 'PRIVATE-SYNTHETIC-METADATA';
    $tagged = substr($jpeg, 0, 2)."\xFF\xFE".pack('n', strlen($marker) + 2).$marker.substr($jpeg, 2);
    $data = ['photo' => UploadedFile::fake()->createWithContent('tagged.jpg', $tagged), 'alt_text' => 'Synthetic photo', 'credit' => 'Synthetic holder', 'license' => 'owned', 'rights_confirmed' => true];
    catalogActAs($member)->postJson(route('catalog.media.store', $listing), [...$data, ...catalogToken($listing)])->assertRedirect();
    $media = CatalogMedia::query()->firstOrFail();
    expect(Storage::disk('catalog')->get($media->path))->not->toContain($marker);
    $ids = CatalogMedia::factory()->count(9)->create(['listing_id' => $listing->id])->modelKeys();
    $revision = $listing->refresh()->latestRevision;
    $revision->update(['data' => [...$revision->data, 'media_ids' => [$media->id, ...$ids]]]);
    $this->postJson(route('catalog.media.store', $listing), [...$data, ...catalogToken($listing)])->assertUnprocessable()->assertJsonValidationErrors('photo');
});

test('public photo loading uses a bounded query count across multiple listings', function () {
    // The public resource must use the eager-loaded approved-media relationship.
    CatalogListing::factory()->count(4)->create()->each(function ($listing) {
        $listing->latestRevision->update(['status' => 'approved']);
        $listing->update(['published_revision_id' => $listing->latest_revision_id]);
    });
    DB::enableQueryLog();
    $this->getJson(route('public.attractions.index'))->assertOk()->assertJsonCount(4, 'data');
    $queries = collect(DB::getQueryLog())->filter(fn ($query) => str_contains($query['query'], 'from "catalog_media"'));
    DB::disableQueryLog();
    expect($queries)->toHaveCount(1);
});

test('native point index exists for bounding box searches', function () {
    $index = DB::selectOne("SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'catalog_revision_geo'");
    expect($index->indexdef)->toContain('USING gist')->toContain('point');
});
