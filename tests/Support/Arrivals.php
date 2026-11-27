<?php

use App\Models\ArrivalObservation;
use App\Models\DataSource;
use App\Models\IngestionBatch;
use App\Models\MetricDefinition;
use App\Models\Organization;
use App\Models\OrganizationMembership;
use App\Models\ReportingGrant;
use App\Models\User;
use App\Services\ArrivalImports;
use Carbon\CarbonImmutable;
use Database\Seeders\MetricDefinitionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

function arrivalSetup(): void
{
    test()->travelTo(CarbonImmutable::parse('2026-11-23 12:00:00'));
    test()->seed(MetricDefinitionSeeder::class);
}
function arrivalActAs(OrganizationMembership $member): TestCase
{
    return test()->actingAs($member->user)->withSession(['active_membership_id' => $member->id]);
}
function arrivalSource(OrganizationMembership $member, array $overrides = []): DataSource
{
    return DataSource::factory()->create(['organization_id' => $member->organization_id, 'created_by' => $member->user_id, ...$overrides]);
}
function arrivalPayload(DataSource $source, array $overrides = []): array
{
    return ['metric_code' => 'visits', 'metric_version' => 1, 'source_id' => $source->id, 'reporting_unit' => 'lgu', 'listing_id' => null,
        'visitor_origin' => 'all', 'period_start' => '2026-01-01', 'period_end' => '2026-01-31', 'grain' => 'monthly', 'value' => 100, ...$overrides];
}
function arrivalDraft(OrganizationMembership $member, array $overrides = [], ?DataSource $source = null): ArrivalObservation
{
    $source ??= arrivalSource($member);
    arrivalActAs($member)->postJson(route('arrivals.store'), arrivalPayload($source, $overrides))->assertRedirect();

    return ArrivalObservation::query()->orderByDesc('id')->firstOrFail();
}
function arrivalApprove(ArrivalObservation $record, OrganizationMembership $author, OrganizationMembership $reviewer): void
{
    if ($record->refresh()->status->value === 'draft') {
        arrivalActAs($author)->postJson(route('arrivals.submit', $record), ['lock_version' => $record->lock_version])->assertRedirect();
    }
    arrivalActAs($reviewer)->postJson(route('arrivals.review', $record), ['lock_version' => $record->refresh()->lock_version,
        'decision' => 'approve', 'reason' => 'Synthetic evidence reviewed against the source register.', 'verification_confirmed' => true])->assertRedirect();
}
function arrivalReported(OrganizationMembership $member, string $code = 'visits', array $overrides = [], ?DataSource $source = null): ArrivalObservation
{
    $source ??= arrivalSource($member);

    return ArrivalObservation::factory()->create(['organization_id' => $member->organization_id, 'lgu_id' => $member->organization->lgu_id,
        'metric_definition_id' => MetricDefinition::query()->where('code', $code)->where('version', 1)->firstOrFail()->id,
        'source_id' => $source->id, 'created_by' => $member->user_id, 'status' => 'verified', 'reviewed_by' => User::factory(),
        'reviewed_at' => now(), ...$overrides]);
}
function arrivalAnalyst(OrganizationMembership $office, string $type = 'region'): OrganizationMembership
{
    $lgu = $office->organization->lgu;
    $organization = Organization::factory()->create(['type' => $type, 'lgu_id' => null,
        'region_id' => $type === 'region' ? $lgu->province->region_id : null, 'province_id' => $type === 'province' ? $lgu->province_id : null]);

    return tenantMember($type === 'region' ? 'regional_analyst' : 'provincial_analyst', $organization);
}
function arrivalGrant(OrganizationMembership $office, OrganizationMembership $analyst): ReportingGrant
{
    arrivalActAs($office)->postJson(route('arrival-sharing.store'), ['grantee_id' => $analyst->organization_id,
        'authority_reference' => 'Synthetic explicit aggregate reporting authority.', 'expires_at' => '2027-01-31', 'independent_authority_confirmed' => true])->assertRedirect();

    return ReportingGrant::query()->orderByDesc('id')->firstOrFail();
}
function arrivalPreview(OrganizationMembership $member, DataSource $source, string $fixture = 'valid.csv'): IngestionBatch
{
    $file = UploadedFile::fake()->createWithContent('arrivals.csv', file_get_contents(base_path('tests/Fixtures/arrivals/'.$fixture)));
    arrivalActAs($member)->post(route('arrival-imports.preview'), ['source_id' => $source->id, 'file' => $file])->assertRedirect();

    return IngestionBatch::query()->orderByDesc('id')->firstOrFail();
}
function arrivalCommit(IngestionBatch $batch): TestResponse
{
    return test()->postJson(route('arrival-imports.commit', $batch), ['preview_hash' => app(ArrivalImports::class)->fingerprint($batch)]);
}
