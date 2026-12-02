<?php

use App\Models\OrganizationMembership;
use App\Models\Region;
use App\Models\User;
use App\Services\LguApplications;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

test('NIR administrators can view user actions and request IP addresses', function () {
    $admin = OrganizationMembership::factory()->regionalAdmin(Region::factory()->create([
        'psgc_code' => LguApplications::REGION_CODE,
    ]))->create();
    $user = User::factory()->create();
    $this->withServerVariables(['REMOTE_ADDR' => '2001:db8::10']);
    $this->withHeader('X-Forwarded-For', '203.0.113.99');
    $this->post(route('super-admin.login.store'), ['email' => $admin->user->email, 'password' => 'password'])->assertRedirect();
    $this->patch(route('admin.accounts.update', $user), ['status' => 'suspended', 'reason' => 'access_removed'])->assertRedirect();

    foreach (['auth.login', 'account.status_changed', 'request.admin.accounts.update'] as $action) {
        $this->assertDatabaseHas('audit_logs', ['actor_id' => $admin->user_id, 'action' => $action, 'ip_address' => '2001:db8::10']);
    }

    $this->get(route('admin.activity.users'))->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertInertia(fn (Assert $page) => $page->component('admin/activity-logs')->where('tab', 'users')
            ->where('events.data.0.ip_address', '2001:db8::10')->where('events.data.0.actor.name', $admin->user->name)
            ->where('events.data.0.action', 'request.admin.accounts.update')->missing('events.data.0.metadata'));
    $this->get(route('dashboard'), ['Purpose' => 'prefetch'])->assertOk();
    $this->assertDatabaseMissing('audit_logs', ['action' => 'request.dashboard']);
    $this->get(route('dashboard'))->assertOk();
    $this->assertDatabaseHas('audit_logs', ['action' => 'request.dashboard', 'actor_id' => $admin->user_id, 'ip_address' => '2001:db8::10']);
});

test('the cache log records writes removals and flushes without storing cache keys or values', function () {
    // A dedicated store keeps these entries apart from the application's own caching during the requests below.
    config(['cache.stores.synthetic' => ['driver' => 'array']]);
    $cache = Cache::store('synthetic');
    $cache->put('synthetic-private-cache-key', 'synthetic-private-cache-value', 60);
    $cache->forget('synthetic-private-cache-key');
    $cache->clear();
    $this->artisan('cache:clear', ['store' => 'synthetic'])->assertSuccessful();

    $url = route('admin.activity.cache');
    $this->get($url)->assertRedirect(route('login'));
    catalogActAs(tenantMember())->getJson($url)->assertForbidden();
    $this->getJson(route('admin.activity.users'))->assertForbidden();
    catalogActAs(platformMember())->get($url)->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/activity-logs')->where('tab', 'cache')
            ->where('events.data', fn (Collection $events) => $events->where('store', 'synthetic')->pluck('operation')->values()->all()
                === ['Flush', 'Flush', 'Remove', 'Write']))
        ->assertDontSee('synthetic-private-cache-key')->assertDontSee('synthetic-private-cache-value');
});
