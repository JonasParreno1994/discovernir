<?php

use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

test('capacity advisories compare only upcoming LGU forecasts with documented limits for the same month', function () {
    arrivalSetup();
    $this->travelTo(CarbonImmutable::parse('2026-07-01 00:00', 'Asia/Manila'));
    $office = tenantMember();
    $other = tenantMember();

    foreach (['06' => 300, '07' => 79, '08' => 80, '09' => 100, '10' => 101, '11' => 120, '12' => 0] as $month => $visits) {
        $start = CarbonImmutable::parse("2025-{$month}-01");
        arrivalReported($office, overrides: [
            'period_start' => $start->toDateString(), 'period_end' => $start->endOfMonth()->toDateString(), 'value' => $visits,
        ]);
    }
    $plan = route('catalog.capacity.index');
    $limit = ['visit_limit' => 100, 'source_reference' => 'Synthetic capacity plan, section 3', 'scope_confirmed' => true];
    foreach (['07', '08', '09', '10', '12'] as $month) {
        catalogActAs($office)->put(route('catalog.capacity.update', "2026-{$month}"), $limit)->assertRedirect($plan);
    }
    catalogActAs($other)->put(route('catalog.capacity.update', '2026-11'), $limit)->assertRedirect($plan);

    catalogActAs($office)->get($plan)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('catalog/capacity-planning')->where('warningPercent', 80)->has('months', 6)
        ->where('months.0.month', '2026-07')->where('months.0.status', 'below')
        ->where('months.1', ['month' => '2026-08', 'forecast' => 80, 'visitLimit' => 100,
            'sourceReference' => $limit['source_reference'], 'status' => 'approaching'])
        ->where('months.2.status', 'at_or_above')->where('months.3.status', 'at_or_above')
        ->where('months.4', ['month' => '2026-11', 'forecast' => 120, 'visitLimit' => null,
            'sourceReference' => null, 'status' => 'unassessed'])
        ->where('months.5.forecast', 0)->where('months.5.status', 'below'));

    $this->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page->where('lguOverview.capacityFlags', 3));
    catalogActAs($other)->get($plan)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('months.4.forecast', null)->where('months.4.visitLimit', 100)->where('months.4.status', 'unassessed'));
});

test('LGU Tourism Accounts can set and clear documented limits within their own office and forecast horizon', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-01 00:00', 'Asia/Manila'));
    $office = tenantMember();
    $member = tenantMember('lgu_staff', $office->organization);
    $other = tenantMember();
    $plan = route('catalog.capacity.index');
    $month = '2026-12';
    $save = route('catalog.capacity.update', $month);
    $clear = route('catalog.capacity.destroy', $month);
    $limit = ['visit_limit' => 100, 'source_reference' => 'Synthetic limit memorandum', 'scope_confirmed' => true];

    $this->get($plan)->assertRedirect(route('login'));
    catalogActAs(platformMember())->getJson($plan)->assertForbidden();
    $this->putJson($save, $limit)->assertForbidden();
    $this->deleteJson($clear)->assertForbidden();

    catalogActAs($office)->putJson($save, ['visit_limit' => 0, 'source_reference' => ' ', 'scope_confirmed' => false])
        ->assertUnprocessable()->assertJsonValidationErrors(['visit_limit', 'source_reference', 'scope_confirmed']);
    $this->putJson(route('catalog.capacity.update', '2026-11'), $limit)->assertNotFound();
    $this->putJson(route('catalog.capacity.update', '2027-01'), $limit)->assertNotFound();
    catalogActAs($member)->get($plan)->assertOk();
    $this->put($save, $limit)->assertRedirect($plan);
    $this->put($save, [...$limit, 'visit_limit' => 125, 'organization_id' => $other->organization_id])->assertRedirect($plan);
    catalogActAs($other)->delete($clear, ['organization_id' => $office->organization_id])->assertRedirect($plan);
    $this->assertDatabaseHas('lgu_monthly_visit_limits', ['organization_id' => $office->organization_id, 'month' => '2026-12-01', 'visit_limit' => 125]);
    $this->assertDatabaseMissing('lgu_monthly_visit_limits', ['organization_id' => $other->organization_id]);
    $this->assertDatabaseCount('lgu_monthly_visit_limits', 1);

    catalogActAs($member)->delete($clear)->assertRedirect($plan);
    $this->assertDatabaseEmpty('lgu_monthly_visit_limits');
    $this->assertDatabaseHas('audit_logs', ['organization_id' => $office->organization_id, 'actor_id' => $member->user_id, 'action' => 'catalog.capacity_limit_cleared']);
});
