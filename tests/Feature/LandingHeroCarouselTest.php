<?php

use Illuminate\Http\UploadedFile;

test('carousel uploads persist through text edits and can be removed', function () {
    catalogActAs(nirDisplayAdministrator());
    $update = route('display-settings.update');
    $content = config('landing-page');
    $this->post($update, [...$content, 'hero_photos' => [
        UploadedFile::fake()->image('coast.jpg', 800, 400),
        UploadedFile::fake()->image('mountains.jpg', 800, 400),
    ]])->assertSessionHasNoErrors();
    $urls = $this->get(route('home'))->inertiaProps('display.hero_urls');
    expect($urls)->toHaveCount(2);
    $this->getJson(route('public.landing'))->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('display.hero_urls', $urls)
        ->assertJsonPath('links.map', route('tourism.map', absolute: false))
        ->assertJsonPath('links.explore', route('tourism.explore', absolute: false));
    foreach ($urls as $url) {
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    }
    $this->post($update, $content)->assertSessionHasNoErrors();
    expect($this->get(route('home'))->inertiaProps('display.hero_urls'))->toBe($urls);
    $this->post($update, [...$content, 'remove_hero_photos' => true])->assertSessionHasNoErrors();
    expect($this->get(route('home'))->inertiaProps('display.hero_urls'))->toBe([]);
    $this->getJson(route('public.landing'))->assertJsonPath('display.hero_urls', []);
    $this->get($urls[0])->assertNotFound();
});
