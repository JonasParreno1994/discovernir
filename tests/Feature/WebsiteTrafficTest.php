<?php

use App\Http\Middleware\RecordSiteVisit;
use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Models\SiteVisit;
use App\Services\LguApplications;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

test('guest page views are counted once per browser and shown on the NIR Tourism dashboard', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-02 10:00', 'Asia/Manila'));
    $admin = OrganizationMembership::factory()->regionalAdmin(Region::factory()->create([
        'psgc_code' => LguApplications::REGION_CODE,
    ]))->create();

    $first = $this->get(route('home'))->assertOk();
    $cookie = $first->getCookie(RecordSiteVisit::COOKIE, false);
    expect($cookie)->not->toBeNull();
    $this->withUnencryptedCookie(RecordSiteVisit::COOKIE, $cookie->getValue())->get(route('register'))->assertOk();
    $this->withHeader('User-Agent', 'Googlebot/2.1')->get(route('home'))->assertOk();
    $this->get(route('home'), ['Purpose' => 'prefetch'])->assertOk();

    expect(SiteVisit::query()->count())->toBe(2)
        ->and(SiteVisit::query()->distinct()->count('visitor_key'))->toBe(1)
        ->and(SiteVisit::query()->pluck('activity')->all())->toContain('Opened the home page', 'Opened the LGU registration form');

    $this->flushHeaders();
    $this->unencryptedCookies = []; // The administrator signs in from a different browser.
    $this->post(route('super-admin.login.store'), ['email' => $admin->user->email, 'password' => 'password'])->assertRedirect();
    $this->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('dashboard')
            ->where('websiteTraffic.week', '2026-11-30')
            ->where('websiteTraffic.nextWeek', null)
            ->where('websiteTraffic.days.2.date', '2026-12-02')
            ->where('websiteTraffic.days.2.visitors', 2)
            ->where('websiteTraffic.totals.visitors', 2)
            ->where('websiteTraffic.totals.actions', 1)
            ->where('websiteTraffic.totals.signedInUsers', 1)
            ->where('websiteTraffic.totals.pageViews', 2)
            ->where('websiteTraffic.activity.data.0.visitor', $admin->user->name)
            ->where('websiteTraffic.activity.data.0.activity', 'Signed in to NIR Tourism')
            ->where('websiteTraffic.activity.data.1.visitor', null));

    $this->get(route('dashboard', ['week' => '2026-11-23']))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('websiteTraffic.week', '2026-11-23')
            ->where('websiteTraffic.nextWeek', '2026-11-30')->where('websiteTraffic.totals.visitors', 0));
    Carbon::setTestNow();
});

test('only NIR Tourism administrators receive website traffic', function () {
    catalogActAs(tenantMember())->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('websiteTraffic', null));
});
