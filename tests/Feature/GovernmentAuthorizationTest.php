<?php

use App\Enums\MembershipRole;
use App\Enums\OrganizationType;
use App\Models\ArrivalObservation;
use App\Models\CatalogListing;
use App\Models\CatalogMedia;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\Province;
use App\Models\User;
use App\Services\OrganizationContext;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => arrivalSetup());

function governmentOffice(?Province $province = null, bool $independent = false): OrganizationMembership
{
    $lgu = Lgu::factory()->create(['province_id' => $province?->id ?? Province::factory(),
        'name' => 'Synthetic review LGU '.fake()->unique()->uuid(),
        'classification' => $independent ? 'highly_urbanized_city' : 'municipality', 'independent_admin_status' => $independent]);

    return tenantMember('lgu_admin', Organization::factory()->create(['lgu_id' => $lgu->id]));
}

function governmentReviewer(OrganizationMembership $office, string $role): OrganizationMembership
{
    $province = $office->organization->lgu->province;

    return $role === 'regional_admin'
        ? OrganizationMembership::factory()->regionalAdmin($province->region)->create()
        : OrganizationMembership::factory()->provincialAdmin($province)->create();
}

function governmentSubmittedListing(OrganizationMembership $office): CatalogListing
{
    $listing = catalogFixture($office);
    catalogActAs($office)->postJson(route('catalog.submit', $listing), [...catalogToken($listing), 'publication_consent' => true])->assertRedirect();

    return $listing->refresh();
}

function governmentSubmittedArrival(OrganizationMembership $office): ArrivalObservation
{
    $record = arrivalDraft($office);
    arrivalActAs($office)->postJson(route('arrivals.submit', $record), ['lock_version' => $record->lock_version])->assertRedirect();

    return $record->refresh();
}

test('provincial bulk arrival review covers all pages for one LGU and rejects a stale queue', function (string $decision) {
    $office = governmentOffice();
    $province = $office->organization->lgu->province;
    $reviewer = governmentReviewer($office, 'provincial_admin');
    $otherLgu = governmentSubmittedArrival(governmentOffice($province));
    $outside = governmentSubmittedArrival(governmentOffice());
    $first = governmentSubmittedArrival($office);
    $own = arrivalReported($office, overrides: [
        'period_start' => '2026-03-01', 'period_end' => '2026-03-31',
        'status' => 'submitted', 'submitted_by' => $reviewer->user_id,
    ]);
    $queue = route('arrivals.queue', ['lgu' => $first->lgu_id]);
    $bulk = route('arrivals.review-lgu', $first->lgu_id);
    foreach ([$office, governmentReviewer($office, 'regional_admin')] as $nonProvincialReviewer) {
        arrivalActAs($nonProvincialReviewer)->get($queue)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->has('lgus', 0)->where('bulkReview', null));
        $this->postJson($bulk)->assertForbidden();
    }
    $token = arrivalActAs($reviewer)->get($queue)->assertOk()->inertiaProps('bulkReview.token');

    $records = collect(range(0, 24))->map(function (int $offset) use ($office, $first) {
        $month = $first->period_start->subMonths($offset + 1);

        return arrivalReported($office, overrides: [
            'period_start' => $month->startOfMonth()->toDateString(),
            'period_end' => $month->endOfMonth()->toDateString(),
            'status' => 'submitted', 'submitted_by' => $office->user_id,
        ], source: $first->source);
    })->push($first);
    $data = ['decision' => $decision, 'reason' => 'Reviewed all eligible submissions against the source.', 'verification_confirmed' => $decision === 'approve'];

    $this->postJson($bulk, [...$data, 'queue_token' => $token])->assertUnprocessable()->assertJsonValidationErrors('queue_token');
    $this->postJson(route('arrivals.review-lgu', $outside->lgu_id), [...$data, 'queue_token' => $token])->assertForbidden();
    $fresh = $this->get($queue)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('observations.data', 25)
        ->where('observations.total', 27)
        ->where('bulkReview.count', 26))->inertiaProps('bulkReview.token');
    if ($decision === 'approve') {
        $this->postJson($bulk, [...$data, 'queue_token' => $fresh, 'verification_confirmed' => false])
            ->assertUnprocessable()->assertJsonValidationErrors('verification_confirmed');
    }
    expect($first->fresh()->status->value)->toBe('submitted');
    $this->postJson($bulk, [...$data, 'queue_token' => $fresh])->assertRedirect($queue);

    $status = $decision === 'approve' ? 'verified' : 'rejected';
    expect(ArrivalObservation::query()->whereIn('id', $records->pluck('id'))->where('status', $status)
        ->where('reviewed_by', $reviewer->user_id)->count())->toBe(26);
    foreach ([$own, $otherLgu, $outside] as $unaffected) {
        expect($unaffected->fresh()->status->value)->toBe('submitted');
    }
})->with(['approve', 'reject']);

test('bulk arrival approval rolls back prior reviews if a later observation fails validation', function () {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, 'provincial_admin');
    $first = governmentSubmittedArrival($office);
    $badSource = arrivalSource($office, ['collected_at' => '2026-01-01']);
    $invalid = arrivalReported($office, overrides: [
        'period_start' => '2026-02-01', 'period_end' => '2026-02-28',
        'status' => 'submitted', 'submitted_by' => $office->user_id,
    ], source: $badSource);
    $token = arrivalActAs($reviewer)->get(route('arrivals.queue', ['lgu' => $first->lgu_id]))
        ->assertOk()->inertiaProps('bulkReview.token');

    $this->postJson(route('arrivals.review-lgu', $first->lgu_id), [
        'queue_token' => $token, 'decision' => 'approve', 'verification_confirmed' => true,
        'reason' => 'Reviewed both submissions against the source register.',
    ])->assertUnprocessable()->assertJsonValidationErrors('bulk_review');

    expect($first->fresh()->status->value)->toBe('submitted')
        ->and($invalid->fresh()->status->value)->toBe('submitted');
    $this->assertDatabaseMissing('audit_logs', ['action' => 'arrivals.verified', 'subject_id' => $first->id]);
});

test('government role migration preserves analysts and accepts the new factory states', function () {
    $regional = OrganizationMembership::factory()->regionalAdmin()->create();
    $provincial = OrganizationMembership::factory()->provincialAdmin()->create();
    expect($regional->organization->type)->toBe(OrganizationType::Region)
        ->and($provincial->organization->type)->toBe(OrganizationType::Province)
        ->and(OrganizationType::Region->roles())->toContain(MembershipRole::RegionalAnalyst, MembershipRole::RegionalAdmin)
        ->and(OrganizationType::Province->roles())->toContain(MembershipRole::ProvincialAnalyst, MembershipRole::ProvincialAdmin);
    $legacy = tenantMember('regional_analyst', $regional->organization);
    expect($legacy->fresh()->role)->toBe(MembershipRole::RegionalAnalyst);
    expect(fn () => DB::transaction(fn () => DB::table('organization_memberships')->where('id', $legacy->id)->update(['role' => 'unrestricted_admin'])))
        ->toThrow(QueryException::class);
});

test('government role migration rollback refuses to rewrite assigned administrators', function () {
    $member = OrganizationMembership::factory()->regionalAdmin()->create();
    $migration = require database_path('migrations/2026_11_23_143252_add_government_administrator_roles_to_memberships.php');
    expect(fn () => $migration->down())->toThrow(RuntimeException::class, 'Reassign government administrator memberships');
    expect($member->fresh()->role)->toBe(MembershipRole::RegionalAdmin);
});

test('government role constraint can roll back and migrate forward with no new role assignments', function () {
    $migration = require database_path('migrations/2026_11_23_143252_add_government_administrator_roles_to_memberships.php');
    $migration->down();
    try {
        $constraint = DB::selectOne("SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conname = 'membership_role'");
        expect($constraint->definition)->not->toContain("'regional_admin'")->not->toContain("'provincial_admin'");
    } finally {
        $migration->up();
    }
    expect(OrganizationMembership::factory()->provincialAdmin()->create()->role)->toBe(MembershipRole::ProvincialAdmin);
});

test('government navigation exposes reviews and reports while leaving data entry disabled', function (string $role) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    catalogActAs($reviewer)->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('tenancy.canReviewCatalog', true)->where('tenancy.canReviewArrivals', true)
        ->where('tenancy.canViewArrivalAggregates', true)->where('tenancy.canManageArrivals', false)
        ->where('tenancy.canManagePlatform', false)->where('tenancy.catalogKind', null)
        ->where('tenancy.canManageLguMemberships', $role === 'regional_admin'));
    $this->get(route('arrival-sharing.index'))->assertForbidden();
    $this->get(route('arrival-sources.index'))->assertForbidden();
    $this->get(route('arrival-imports.index'))->assertForbidden();
    $this->get(route('admin.accounts.index'))->assertForbidden();
})->with(['regional_admin', 'provincial_admin']);

test('government reviewers independently approve or reject catalog and arrival submissions', function (string $role, string $decision) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    $listing = governmentSubmittedListing($office);
    $record = governmentSubmittedArrival($office);
    $title = $listing->latestRevision->title;
    $value = $record->value;
    catalogActAs($reviewer)->get(route('moderation.show', $listing))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('permissions.review', true)->where('permissions.edit', false));
    $this->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => $decision,
        'reason' => 'Synthetic government evidence review.', 'verification_confirmed' => true])->assertRedirect();
    $this->get(route('arrivals.show', $record))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('permissions.review', true)->where('permissions.correct', false)->where('permissions.void', false));
    $this->postJson(route('arrivals.review', $record), ['lock_version' => $record->lock_version, 'decision' => $decision,
        'reason' => 'Synthetic government source verification.', 'verification_confirmed' => true])->assertRedirect();
    expect($listing->refresh()->latestRevision->status->value)->toBe($decision === 'approve' ? 'approved' : 'rejected')
        ->and($listing->latestRevision->title)->toBe($title)
        ->and($record->refresh()->status->value)->toBe($decision === 'approve' ? 'verified' : 'rejected')
        ->and($record->value)->toBe($value)->and($record->reviewed_by)->toBe($reviewer->user_id);
    $this->assertDatabaseHas('audit_logs', ['action' => $decision === 'approve' ? 'catalog.approved' : 'catalog.rejected', 'actor_id' => $reviewer->user_id]);
    $this->assertDatabaseHas('audit_logs', ['action' => $decision === 'approve' ? 'arrivals.verified' : 'arrivals.rejected', 'actor_id' => $reviewer->user_id]);
})->with([
    ['regional_admin', 'approve'], ['regional_admin', 'reject'],
    ['provincial_admin', 'approve'], ['provincial_admin', 'reject'],
]);

test('government review queues enforce geographic scope and independent city authority', function (string $role) {
    $inside = governmentOffice();
    $province = $inside->organization->lgu->province;
    $otherProvince = Province::factory()->create(['region_id' => $province->region_id]);
    $second = governmentOffice($otherProvince);
    $independent = governmentOffice($province, true);
    $outside = governmentOffice();
    $reviewer = governmentReviewer($inside, $role);
    $offices = [$inside, $second, $independent, $outside];
    $listings = array_map(fn ($office) => governmentSubmittedListing($office), $offices);
    $arrivals = array_map(fn ($office) => governmentSubmittedArrival($office), $offices);
    $permitted = $role === 'regional_admin' ? [0, 1, 2] : [0];
    catalogActAs($reviewer)->get(route('moderation.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('listings.data', count($permitted))->where('listings.data', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all()
            === collect($permitted)->map(fn ($index) => $listings[$index]->id)->sort()->values()->all()));
    $this->get(route('arrivals.queue'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('observations.data', count($permitted))->where('observations.data', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all()
            === collect($permitted)->map(fn ($index) => $arrivals[$index]->id)->sort()->values()->all()));
    foreach (array_diff([0, 1, 2, 3], $permitted) as $index) {
        $this->get(route('moderation.show', $listings[$index]))->assertNotFound();
        $this->postJson(route('catalog.review', $listings[$index]), [...catalogToken($listings[$index]), 'decision' => 'approve', 'reason' => 'Synthetic forbidden review.', 'verification_confirmed' => true])->assertForbidden();
        $this->get(route('arrivals.show', $arrivals[$index]))->assertForbidden();
        $this->postJson(route('arrivals.review', $arrivals[$index]), ['lock_version' => 2, 'decision' => 'approve', 'reason' => 'Synthetic forbidden review.', 'verification_confirmed' => true])->assertForbidden();
    }
})->with(['regional_admin', 'provincial_admin']);

test('government reviewers can review submitted enterprises without gaining enterprise ownership', function (string $role) {
    $office = governmentOffice();
    $enterprise = tenantMember('enterprise_owner', Organization::factory()->create(['type' => 'enterprise', 'lgu_id' => $office->organization->lgu_id]));
    $listing = governmentSubmittedListing($enterprise);
    $reviewer = governmentReviewer($office, $role);
    catalogActAs($reviewer)->get(route('moderation.show', $listing))->assertOk();
    $this->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Synthetic enterprise registration reviewed.', 'verification_confirmed' => true])->assertRedirect();
    $this->patchJson(route('catalog.update', $listing), [])->assertForbidden();
    expect($listing->refresh()->organization_id)->toBe($enterprise->organization_id);
})->with(['regional_admin', 'provincial_admin']);

test('government roles cannot create edit submit withdraw delete or void LGU source records', function (string $role) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    $listing = governmentSubmittedListing($office);
    $record = governmentSubmittedArrival($office);
    arrivalApprove($record, $office, $reviewer);
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Synthetic independent publication review.', 'verification_confirmed' => true])->assertRedirect();
    foreach ([['post', route('catalog.store', 'attraction')], ['post', route('catalog.store', 'enterprise')],
        ['patch', route('catalog.update', $listing)], ['delete', route('catalog.destroy', $listing)],
        ['post', route('catalog.submit', $listing)], ['post', route('catalog.withdraw', $listing)],
        ['post', route('catalog.media.store', $listing)], ['post', route('arrivals.store')],
        ['post', route('arrivals.submit', $record)], ['post', route('arrivals.correct', $record)],
        ['post', route('arrivals.void', $record)], ['post', route('arrival-sources.store')], ['post', route('arrival-sharing.store')]] as [$method, $url]) {
        // Exercise each policy independently while retaining the real rate-limit middleware.
        $this->travel(1)->minutes();
        $this->{$method.'Json'}($url, [])->assertForbidden();
    }
    expect($record->refresh()->status->value)->toBe('verified')->and($record->value)->toBe(100)
        ->and($listing->refresh()->published_revision_id)->not->toBeNull();
})->with(['regional_admin', 'provincial_admin']);

test('government reviews never expose unsubmitted drafts media or correction values', function (string $role) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    $draftListing = catalogFixture($office);
    $media = CatalogMedia::factory()->create(['listing_id' => $draftListing->id]);
    $draftArrival = arrivalDraft($office);
    $approved = arrivalReported($office, overrides: ['period_start' => '2026-02-01', 'period_end' => '2026-02-28']);
    arrivalActAs($office)->postJson(route('arrivals.correct', $approved), ['lock_version' => $approved->lock_version,
        'source_id' => $approved->source_id, 'value' => 987654, 'reason' => 'Synthetic unpublished correction.'])->assertRedirect();
    catalogActAs($reviewer)->get(route('moderation.show', $draftListing))->assertNotFound();
    $this->get(route('catalog.media.show', $media))->assertForbidden();
    $this->get(route('arrivals.show', $draftArrival))->assertForbidden();
    $this->get(route('arrivals.show', $approved))->assertOk()->assertInertia(fn (Assert $page) => $page->has('corrections', 0));
    $this->get(route('arrivals.show', $approved->corrections()->sole()))->assertForbidden();
})->with(['regional_admin', 'provincial_admin']);

test('government membership switching cannot bypass independent review', function (string $role) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    $reviewer->update(['user_id' => $office->user_id]);
    $reviewer->unsetRelation('user');
    $listing = governmentSubmittedListing($office);
    $record = governmentSubmittedArrival($office);
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Synthetic forbidden self approval.', 'verification_confirmed' => true])->assertForbidden();
    $this->postJson(route('arrivals.review', $record), ['lock_version' => $record->lock_version, 'decision' => 'approve', 'reason' => 'Synthetic forbidden self approval.', 'verification_confirmed' => true])->assertForbidden();
})->with(['regional_admin', 'provincial_admin']);

test('regional administrators approve only LGU assignments in their region with audit and session revocation', function () {
    $office = governmentOffice();
    $office->update(['status' => 'pending']);
    $reviewer = governmentReviewer($office, 'regional_admin');
    $outside = governmentOffice();
    DB::table('sessions')->insert(['id' => 'synthetic-government-approval-session', 'user_id' => $office->user_id, 'payload' => '', 'last_activity' => time()]);
    catalogActAs($reviewer)->get(route('government.lgu-memberships.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('offices.data', 1)->where('offices.data.0.id', $office->organization_id)->where('offices.data.0.pending_memberships_count', 1));
    $this->get(route('members.index', $office->organization))->assertOk()->assertInertia(fn (Assert $page) => $page->where('roles', ['lgu_admin', 'lgu_staff']));
    $this->patchJson(route('memberships.update', [$office->organization, $office]), ['role' => 'lgu_admin', 'status' => 'approved'])->assertRedirect();
    expect($office->fresh()->status->value)->toBe('approved')->and($office->fresh()->approved_by)->toBe($reviewer->user_id);
    $this->assertDatabaseHas('audit_logs', ['action' => 'membership.assigned', 'actor_id' => $reviewer->user_id]);
    $this->assertDatabaseMissing('sessions', ['id' => 'synthetic-government-approval-session']);
    $this->patchJson(route('memberships.update', [$outside->organization, $outside]), ['role' => 'lgu_staff', 'status' => 'approved'])->assertForbidden();
    $this->get(route('members.index', $outside->organization))->assertForbidden();
    $this->patchJson(route('memberships.update', [$office->organization, $office]), ['role' => 'regional_admin', 'status' => 'approved'])->assertUnprocessable();
    $this->postJson(route('memberships.store', $reviewer->organization), ['email' => $outside->user->email, 'role' => 'regional_admin', 'status' => 'approved'])->assertForbidden();
});

test('provincial administrators cannot approve LGU memberships or assign privileged roles', function () {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, 'provincial_admin');
    catalogActAs($reviewer)->get(route('government.lgu-memberships.index'))->assertForbidden();
    $this->get(route('members.index', $office->organization))->assertForbidden();
    $this->patchJson(route('memberships.update', [$office->organization, $office]), ['role' => 'lgu_admin', 'status' => 'approved'])->assertForbidden();
});

test('reporting only analysts retain grant access without membership or review privileges', function (string $type) {
    $office = governmentOffice();
    $analyst = arrivalAnalyst($office, $type);
    $listing = governmentSubmittedListing($office);
    $record = governmentSubmittedArrival($office);
    catalogActAs($analyst)->get(route('moderation.index'))->assertForbidden();
    $this->get(route('arrivals.queue'))->assertForbidden();
    $this->get(route('government.lgu-memberships.index'))->assertForbidden();
    $this->get(route('arrival-reports.aggregate'))->assertOk()->assertInertia(fn (Assert $page) => $page->has('groups', 0));
    $this->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve', 'reason' => 'Synthetic forbidden analyst review.', 'verification_confirmed' => true])->assertForbidden();
    $this->postJson(route('arrivals.review', $record), ['lock_version' => $record->lock_version, 'decision' => 'approve', 'reason' => 'Synthetic forbidden analyst review.', 'verification_confirmed' => true])->assertForbidden();
    $this->patchJson(route('memberships.update', [$office->organization, $office]), ['role' => 'lgu_staff', 'status' => 'approved'])->assertForbidden();
    arrivalReported($office);
    arrivalGrant($office, $analyst);
    catalogActAs($analyst)->get(route('arrival-reports.aggregate'))->assertOk()->assertInertia(fn (Assert $page) => $page->has('groups', 1));
    expect($analyst->fresh()->role->value)->toBe($type === 'region' ? 'regional_analyst' : 'provincial_analyst');
})->with(['region', 'province']);

test('government aggregate views include only assigned offices and approved compatible records', function (string $role) {
    $office = governmentOffice();
    $province = $office->organization->lgu->province;
    $second = governmentOffice(Province::factory()->create(['region_id' => $province->region_id]));
    $independent = governmentOffice($province, true);
    $outside = governmentOffice();
    foreach ([$office, $second, $independent, $outside] as $member) {
        arrivalReported($member);
    }
    $reviewer = governmentReviewer($office, $role);
    $allowed = $role === 'regional_admin' ? 3 : 1;
    catalogActAs($reviewer)->get(route('arrival-reports.aggregate'))->assertOk()->assertInertia(function (Assert $page) use ($allowed, $outside) {
        $page->where('authorized_offices', $allowed)->where('granted_offices', 0)
            ->where('groups', fn ($groups) => collect($groups)->flatMap(fn ($group) => $group['lgus'])->count() === $allowed
                && ! collect($groups)->flatMap(fn ($group) => $group['lgus'])->pluck('name')->contains($outside->organization->lgu->name));
    });
})->with(['regional_admin', 'provincial_admin']);

test('an independent city reporting grant does not confer provincial review authority', function () {
    $office = governmentOffice();
    $independent = governmentOffice($office->organization->lgu->province, true);
    $reviewer = governmentReviewer($office, 'provincial_admin');
    $record = governmentSubmittedArrival($independent);
    arrivalGrant($independent, $reviewer);
    catalogActAs($reviewer)->get(route('arrivals.show', $record))->assertForbidden();
    $this->postJson(route('arrivals.review', $record), ['lock_version' => $record->lock_version, 'decision' => 'approve', 'reason' => 'Synthetic forbidden HUC review.', 'verification_confirmed' => true])->assertForbidden();
    $record->update(['status' => 'verified']);
    $this->get(route('arrival-reports.aggregate'))->assertOk()->assertInertia(fn (Assert $page) => $page->has('groups', 1)->where('authorized_offices', 2));
});

test('suspended or unavailable government assignments are rechecked on the next request', function (string $role, string $change) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    catalogActAs($reviewer)->get(route('arrivals.queue'))->assertOk();
    match ($change) {
        'suspended' => $reviewer->update(['status' => 'suspended']),
        'inactive' => $reviewer->organization->update(['is_active' => false]),
        'unverified' => $reviewer->organization->update(['verification_status' => 'pending']),
    };
    $this->get(route('arrivals.queue'))->assertForbidden()->assertSessionMissing('active_membership_id');
    $this->get(route('moderation.index'))->assertForbidden();
})->with([
    ['regional_admin', 'suspended'], ['regional_admin', 'inactive'], ['regional_admin', 'unverified'],
    ['provincial_admin', 'suspended'], ['provincial_admin', 'inactive'], ['provincial_admin', 'unverified'],
]);

test('incompatible government role and organization cannot establish a context', function () {
    $member = OrganizationMembership::factory()->provincialAdmin()->create();
    $member->update(['role' => MembershipRole::RegionalAdmin]);
    catalogActAs($member)->get(route('arrivals.queue'))->assertForbidden()->assertSessionMissing('active_membership_id');
    expect(app(OrganizationContext::class)->membership())->toBeNull();
});

test('platform administrators explicitly assign government roles without changing analyst memberships', function (string $role) {
    $platform = platformMember();
    $office = governmentOffice();
    $analyst = arrivalAnalyst($office, $role === 'regional_admin' ? 'region' : 'province');
    $user = User::factory()->create();
    catalogActAs($platform)->postJson(route('memberships.store', $analyst->organization), ['email' => $user->email, 'role' => $role, 'status' => 'approved'])->assertRedirect();
    $this->assertDatabaseHas('organization_memberships', ['organization_id' => $analyst->organization_id, 'user_id' => $user->id,
        'role' => $role, 'status' => 'approved', 'approved_by' => $platform->user_id]);
    expect($analyst->fresh()->role->value)->toBe($role === 'regional_admin' ? 'regional_analyst' : 'provincial_analyst');
})->with(['regional_admin', 'provincial_admin']);

test('a regional administrator cannot assign themselves an LGU editing role', function () {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, 'regional_admin');
    catalogActAs($reviewer)->postJson(route('memberships.store', $office->organization), ['email' => $reviewer->user->email,
        'role' => 'lgu_admin', 'status' => 'approved'])->assertForbidden();
    $this->assertDatabaseMissing('organization_memberships', ['organization_id' => $office->organization_id, 'user_id' => $reviewer->user_id]);
});

test('a government contributor cannot approve a catalog revision created and submitted by someone else', function (string $role) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    $listing = governmentSubmittedListing($office);
    $listing->latestRevision->update(['contributor_ids' => [$office->user_id, $reviewer->user_id]]);
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve',
        'reason' => 'Synthetic forbidden contributor approval.', 'verification_confirmed' => true])->assertForbidden();
})->with(['regional_admin', 'provincial_admin']);

test('government review of a publication hides the owners newer private draft', function (string $role) {
    $office = governmentOffice();
    $reviewer = governmentReviewer($office, $role);
    $listing = governmentSubmittedListing($office);
    catalogActAs($reviewer)->postJson(route('catalog.review', $listing), [...catalogToken($listing), 'decision' => 'approve',
        'reason' => 'Synthetic independent publication review.', 'verification_confirmed' => true])->assertRedirect();
    $published = $listing->refresh()->publishedRevision;
    $privateTitle = 'Synthetic unpublished owner draft';
    $draft = $listing->revisions()->create(['version' => 2, 'normalized_title' => hash('sha256', $privateTitle), 'status' => 'draft',
        'title' => $privateTitle, 'category_id' => $published->category_id, 'created_by' => $office->user_id,
        'data' => [...$published->data, 'title' => $privateTitle]]);
    $listing->update(['latest_revision_id' => $draft->id]);
    catalogActAs($reviewer)->get(route('moderation.show', $listing))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('revision.id', $published->id)->where('revision.title', $published->title)
        ->has('history', 1)->where('permissions.review', false)->where('permissions.edit', false));
})->with(['regional_admin', 'provincial_admin']);
