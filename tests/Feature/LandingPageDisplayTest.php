<?php

use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Services\LguApplications;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function nirDisplayAdministrator(): OrganizationMembership
{
    return OrganizationMembership::factory()->regionalAdmin(Region::factory()->create([
        'psgc_code' => LguApplications::REGION_CODE,
    ]))->create();
}

test('the homepage advertises the social share image and falls back to the hero photo', function () {
    catalogActAs(nirDisplayAdministrator());
    $update = route('display-settings.update');
    $content = config('landing-page');

    $this->post($update, [
        ...$content, 'banner' => UploadedFile::fake()->image('hero.jpg', 1200, 630),
    ])->assertSessionHasNoErrors();
    $fallback = $this->get(route('home'))->inertiaProps('display.hero_urls.0');
    $this->get(route('home'))->assertSee('<meta property="og:image" content="'.url($fallback).'">', false);

    $this->post($update, [
        ...$content, 'social_image' => UploadedFile::fake()->image('share.png', 1200, 630),
    ])->assertSessionHasNoErrors();

    $homepage = $this->get(route('home'), ['User-Agent' => 'facebookexternalhit/1.1']);
    $image = $homepage->inertiaProps('display.social_image_url');
    expect($image)->toStartWith('/site-social-image/');
    $homepage->assertSee('<meta property="og:image" content="'.url($image).'">', false)
        ->assertSee('<meta property="og:url" content="'.url('/').'">', false)
        ->assertSee('<meta property="og:title"', false);
    $this->get($image)->assertOk()->assertHeader('Content-Type', 'image/jpeg');

    $this->post($update, [...$content, 'remove_social_image' => '1'])->assertSessionHasNoErrors();
    $this->get($image)->assertNotFound();
    $this->get(route('home'))->assertSee('<meta property="og:image" content="'.url($fallback).'">', false);
});

test('the landing page uses the default content before an administrator saves changes', function () {
    $this->get(route('home'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('welcome')->where('display.content.site_name', 'Discover NIR')
        ->where('display.content.show_header_site_name', true)->where('display.content.header_logo_size', 'standard')
        ->where('display.logo_url', null)->has('display.hero_urls', 0)->has('display.content.registration_steps', 3));
});

test('the NIR Tourism administrator can publish copy and a logo to the public landing page', function () {
    $admin = nirDisplayAdministrator();
    $editor = route('display-settings.edit');
    catalogActAs($admin)->get($editor)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/display-settings')->where('tenancy.canManageDisplaySettings', true));

    $content = [...config('landing-page'), 'site_name' => 'Visit Negros', 'browser_title' => 'Visit Negros Tourism',
        'hero_title' => 'Your next trip', 'registration_button' => 'Register an LGU', 'footer_text' => null];
    $content['registration_steps'][0]['title'] = 'Start here';
    $content['footer_name'] = 'Negros Tourism Directory';
    $content['footer_labels']['explore'] = 'Plan Your Trip';
    $content['footer_labels']['map'] = 'Find Places on the Map';
    $this->post(route('display-settings.update'), [...$content, 'logo' => UploadedFile::fake()->image('brand.png', 96, 80),
        'footer_logo' => UploadedFile::fake()->image('footer.png', 120, 60)])
        ->assertRedirect($editor)->assertSessionHasNoErrors();

    $landing = $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.content', $content)->missing('display.logo_png'));
    $logo = $landing->inertiaProps('display.logo_url');
    $footerLogo = $landing->inertiaProps('display.footer_logo_url');
    expect($footerLogo)->toStartWith('/site-footer-logo/');
    $this->get($footerLogo)->assertOk()->assertHeader('Content-Type', 'image/png');
    expect($logo)->toStartWith('/site-logo/');
    $landing->assertSee('>Visit Negros Tourism</title>', false)->assertSee('href="'.$logo.'" type="image/png"', false);
    expect(substr_count($landing->getContent(), 'data-inertia="site-icon"'))->toBe(1);
    $this->get($logo)->assertOk()->assertHeader('Content-Type', 'image/png');
    $this->assertDatabaseHas('audit_logs', ['action' => 'display.landing_page_updated', 'actor_id' => $admin->user_id]);

    $this->post(route('display-settings.update'), [...$content, 'hero_title' => 'Explore Negros'])
        ->assertRedirect($editor)->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.content.hero_title', 'Explore Negros')->where('display.logo_url', $logo));

    $this->post(route('display-settings.update'), [...$content, 'remove_logo' => '1'])
        ->assertRedirect($editor)->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('display.logo_url', null));
    $this->get($logo)->assertNotFound();
    $this->get($footerLogo)->assertOk();
    $this->post(route('display-settings.update'), [...$content, 'remove_footer_logo' => '1'])->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('display.footer_logo_url', null));
    $this->get($footerLogo)->assertNotFound();
});

test('an LGU account cannot edit or publish landing page settings', function () {
    catalogActAs(tenantMember())->get(route('display-settings.edit'))->assertForbidden();
    $this->postJson(route('display-settings.update'), config('landing-page'))->assertForbidden();
    $this->postJson(route('display-settings.hero-gallery.store'))->assertForbidden();
    $this->patchJson(route('display-settings.hero-gallery.reorder'))->assertForbidden();
    $this->deleteJson(route('display-settings.hero-gallery.destroy', Str::uuid()->toString()))->assertForbidden();
});

test('all three tourism portals use the current site logo in the sidebar and browser tab', function () {
    $admin = nirDisplayAdministrator();
    $lgu = tenantMember();
    $enterprise = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise']));
    $dashboard = route('dashboard');
    $update = route('display-settings.update');
    $content = config('landing-page');

    catalogActAs($admin)->withSession(['tourism_portal' => 'admin'])->get($dashboard)
        ->assertInertia(fn (Assert $page) => $page->where('siteLogoUrl', null));
    $this->post($update, [...$content, 'logo' => UploadedFile::fake()->image('portal-logo.png')])
        ->assertRedirect()->assertSessionHasNoErrors();
    $logo = $this->get(route('home'))->inertiaProps('display.logo_url');
    expect($logo)->toStartWith('/site-logo/');
    $this->post(route('logout'))->assertRedirect();
    $this->get(route('super-admin.login'))->assertSee('href="'.$logo.'" type="image/png"', false);

    foreach (['admin' => $admin, 'lgu' => $lgu, 'enterprise' => $enterprise] as $portal => $member) {
        $response = catalogActAs($member)->withSession(['tourism_portal' => $portal])->get($dashboard)
            ->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('tenancy.active.id', $member->id)->where('siteLogoUrl', $logo));
        $response->assertSee('href="'.$logo.'" type="image/png"', false);
        expect(substr_count($response->getContent(), 'data-inertia="site-icon"'))->toBe(1);
    }

    catalogActAs($admin)->withSession(['tourism_portal' => 'admin'])->post($update, [...$content, 'remove_logo' => '1'])
        ->assertRedirect()->assertSessionHasNoErrors();
    $this->get($dashboard)->assertInertia(fn (Assert $page) => $page->where('siteLogoUrl', null))
        ->assertSee('href="/favicon.svg" type="image/svg+xml"', false);
});

test('an administrator can hide the name in the public header and resize the current logo', function () {
    catalogActAs(nirDisplayAdministrator());
    $update = route('display-settings.update');
    $editor = route('display-settings.edit');
    $content = config('landing-page');
    unset($content['show_header_site_name'], $content['header_logo_size']);

    $this->post($update, [...$content, 'logo' => UploadedFile::fake()->image('brand.png', 1536, 1024)])
        ->assertRedirect($editor)->assertSessionHasNoErrors();
    $logo = $this->get(route('home'))->inertiaProps('display.logo_url');
    $image = $this->get($logo)->assertOk()->assertHeader('Content-Type', 'image/png');
    expect(array_slice(getimagesizefromstring($image->getContent()), 0, 2))->toBe([1536, 1024]);

    $this->post($update, [...$content, 'show_header_site_name' => '0', 'header_logo_size' => 'extra-large'])
        ->assertRedirect($editor)->assertSessionHasNoErrors();
    $this->post($update, [...$content, 'hero_title' => 'Explore Negros'])->assertSessionHasNoErrors();

    $this->get($editor)->assertInertia(fn (Assert $page) => $page
        ->where('settings.content.show_header_site_name', false)
        ->where('settings.content.header_logo_size', 'extra-large'));
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.content.site_name', 'Discover NIR')
        ->where('display.content.show_header_site_name', false)
        ->where('display.content.header_logo_size', 'extra-large')
        ->where('display.logo_url', $logo));

    $this->post($update, [...$content, 'show_header_site_name' => 'invalid', 'header_logo_size' => 'invalid'])
        ->assertSessionHasErrors(['show_header_site_name', 'header_logo_size']);
});

test('an administrator can publish and clear multiline landing page history', function () {
    catalogActAs(nirDisplayAdministrator());
    $update = route('display-settings.update');
    $defaults = config('landing-page');
    $body = "First paragraph.\n\nSecond paragraph.";

    $this->post($update, [...$defaults, 'history_title' => 'Regional History', 'history_body' => $body])
        ->assertRedirect(route('display-settings.edit'))->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.content.history_title', 'Regional History')->where('display.content.history_body', $body));

    unset($defaults['history_title'], $defaults['history_body']);
    $this->post($update, [...$defaults, 'hero_title' => 'Explore Negros'])->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.content.history_title', 'Regional History')->where('display.content.history_body', $body));

    $this->post($update, [...$defaults, 'history_body' => ''])->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('display.content.history_body', null));
});

test('the landscape header image is saved and removed independently of the browser logo', function () {
    catalogActAs(nirDisplayAdministrator());
    $update = route('display-settings.update');
    $content = config('landing-page');

    $this->post($update, [
        ...$content,
        'logo' => UploadedFile::fake()->image('logo.png', 96, 96),
        'header_image' => UploadedFile::fake()->image('header.png', 768, 192),
    ])->assertRedirect(route('display-settings.edit'))->assertSessionHasNoErrors();

    $landing = $this->get(route('home'));
    $logo = $landing->inertiaProps('display.logo_url');
    $headerImage = $landing->inertiaProps('display.header_image_url');
    $landing->assertSee('href="'.$logo.'" type="image/png"', false);
    expect($headerImage)->toStartWith('/site-header-image/');
    $image = $this->get($headerImage)->assertOk()->assertHeader('Content-Type', 'image/png');
    expect(array_slice(getimagesizefromstring($image->getContent()), 0, 2))->toBe([768, 192]);

    $this->post($update, [...$content, 'header_image' => UploadedFile::fake()->image('portrait.png', 192, 768)])
        ->assertSessionHasErrors('header_image');
    $this->get(route('display-settings.edit'))->assertInertia(fn (Assert $page) => $page
        ->where('settings.header_image_url', $headerImage)->missing('settings.header_image_png'));

    $this->post($update, [...$content, 'remove_header_image' => '1'])->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.header_image_url', null)->where('display.logo_url', $logo));
    $this->get($headerImage)->assertNotFound();
    $this->get($logo)->assertOk();
});

test('the administrator can upload replace and remove the landing page banner', function () {
    catalogActAs(nirDisplayAdministrator());
    $update = route('display-settings.update');
    $content = config('landing-page');

    $this->post($update, [...$content, 'banner' => UploadedFile::fake()->image('coast.jpg', 1200, 500)])
        ->assertRedirect()->assertSessionHasNoErrors();
    $first = $this->get(route('home'))->inertiaProps('display.banner_url');
    expect($first)->toStartWith('/site-banner/');
    $this->get($first)->assertOk()->assertHeader('Content-Type', 'image/jpeg');

    $this->post($update, [...$content, 'hero_title' => 'Discover the Region'])->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('display.banner_url', $first));

    $this->post($update, [...$content, 'banner' => UploadedFile::fake()->image('landscape.png', 1100, 500)])
        ->assertSessionHasNoErrors();
    $second = $this->get(route('home'))->inertiaProps('display.banner_url');
    expect($second)->not->toBe($first);
    $this->get($first)->assertNotFound();
    $this->post($update, [...$content, 'remove_banner' => '1'])->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('display.banner_url', null));
    $this->get($second)->assertNotFound();
});

test('an administrator can retain a banner, add photos, reorder the gallery and remove one photo', function () {
    catalogActAs(nirDisplayAdministrator());
    $editor = route('display-settings.edit');
    $upload = route('display-settings.hero-gallery.store');
    $order = route('display-settings.hero-gallery.reorder');
    $content = config('landing-page');

    $this->post(route('display-settings.update'), [
        ...$content, 'banner' => UploadedFile::fake()->image('existing.jpg', 640, 360),
    ])->assertRedirect($editor);
    $original = $this->get(route('home'))->inertiaProps('display.hero_gallery.0');

    foreach (['coast.jpg', 'mountain.png'] as $filename) {
        $this->post($upload, ['photo' => UploadedFile::fake()->image($filename, 640, 360)])->assertRedirect($editor)->assertSessionHasNoErrors();
    }

    $gallery = $this->get($editor)->assertInertia(fn (Assert $page) => $page
        ->has('settings.hero_gallery', 3)->where('settings.hero_gallery.0.id', $original['id'])
        ->missing('settings.hero_gallery.0.image'))->inertiaProps('settings.hero_gallery');
    $ids = array_column($gallery, 'id');
    $this->get($original['url'])->assertOk()->assertHeader('Content-Type', 'image/jpeg');

    $this->patchJson($order, ['ids' => [$ids[0], $ids[1]]])->assertUnprocessable()->assertJsonValidationErrors('ids');
    $this->patch($order, ['ids' => [$ids[2], $ids[0], $ids[1]]])->assertRedirect($editor)->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.hero_urls', [$gallery[2]['url'], $gallery[0]['url'], $gallery[1]['url']]));
    $this->get($gallery[2]['url'])->assertOk()->assertHeader('Content-Type', 'image/jpeg');

    $this->delete(route('display-settings.hero-gallery.destroy', $ids[0]))->assertRedirect($editor);
    $this->post(route('display-settings.update'), [...$content, 'hero_title' => 'Discover the Region'])->assertRedirect($editor);
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
        ->where('display.hero_urls', [$gallery[2]['url'], $gallery[1]['url']])
        ->where('display.content.hero_title', 'Discover the Region'));
    $this->get($original['url'])->assertNotFound();
});

test('individual gallery uploads reject invalid images and enforce the gallery limit', function () {
    catalogActAs(nirDisplayAdministrator());
    $upload = route('display-settings.hero-gallery.store');
    $photo = fn () => UploadedFile::fake()->image('scenery.jpg', 64, 64);

    $this->post($upload, ['photo' => UploadedFile::fake()->create('invalid.pdf', 2, 'application/pdf')])
        ->assertSessionHasErrors('photo');
    for ($index = 0; $index < 8; $index++) {
        $this->post($upload, ['photo' => $photo()])->assertSessionHasNoErrors();
    }
    $this->post($upload, ['photo' => $photo()])->assertSessionHasErrors('photo');
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->has('display.hero_urls', 8));

    $this->post(route('display-settings.update'), [...config('landing-page'), 'hero_photos' => [$photo(), $photo()]])
        ->assertSessionHasNoErrors();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->has('display.hero_urls', 2));
});

test('the editor rejects invalid uploads, malformed guides and contradictory logo changes', function () {
    catalogActAs(nirDisplayAdministrator())->post(route('display-settings.update'), [
        ...config('landing-page'), 'logo' => UploadedFile::fake()->create('brand.svg', 2, 'image/svg+xml'),
        'registration_steps' => [['title' => 'Incomplete', 'description' => 'One step']],
    ])->assertSessionHasErrors(['logo', 'registration_steps']);

    $this->post(route('display-settings.update'), [
        ...config('landing-page'), 'logo' => UploadedFile::fake()->image('too-wide.png', 2049, 400),
    ])->assertSessionHasErrors('logo');

    $this->post(route('display-settings.update'), [
        ...config('landing-page'), 'logo' => UploadedFile::fake()->image('brand.png'), 'remove_logo' => '1',
    ])->assertSessionHasErrors('logo');

    $this->get(route('display.logo', Str::uuid()->toString()))->assertNotFound();
});
