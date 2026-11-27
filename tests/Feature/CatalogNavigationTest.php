<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\CatalogMedia;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function catalogInertiaHeaders(): array
{
    return ['X-Inertia' => 'true', 'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(Request::create('/')) ?? '',
        'X-Requested-With' => 'XMLHttpRequest', 'Accept' => 'text/html, application/xhtml+xml'];
}

test('Inertia page navigation preserves the correct catalog validation return page without a referrer', function () {
    $member = tenantMember();
    $listing = catalogFixture($member);
    catalogActAs($member)->get(route('catalog.create', 'attraction'))->assertOk();
    $this->get(route('catalog.show', $listing), catalogInertiaHeaders())
        ->assertOk()->assertSessionHas('_previous.url', route('catalog.show', $listing));
    $this->post(route('catalog.media.store', $listing), catalogToken($listing))
        ->assertSessionHasErrors('photo')->assertRedirect(route('catalog.show', $listing));
});
test('private photo previews and prefetched pages never replace the current catalog page', function () {
    Storage::fake('catalog');
    $member = tenantMember();
    $listing = catalogFixture($member);
    $other = catalogFixture($member);
    $media = CatalogMedia::factory()->create(['listing_id' => $listing->id]);
    Storage::disk('catalog')->put($media->path, UploadedFile::fake()->image('synthetic.jpg', 100, 100)->getContent());
    catalogActAs($member)->get(route('catalog.show', $listing))->assertOk();
    $this->get(route('catalog.media.show', $media))->assertOk()->assertSessionHas('_previous.url', route('catalog.show', $listing));
    $this->get(route('catalog.show', $other), [...catalogInertiaHeaders(), 'X-Inertia-Prefetch' => 'true'])
        ->assertOk()->assertSessionHas('_previous.url', route('catalog.show', $listing));
});
