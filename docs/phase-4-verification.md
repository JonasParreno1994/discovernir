# Phase 4 verification

Implemented locally on 23 November 2026. Scope: arrival definitions, provenance, observations, CSV preview/commit, duplicate reconciliation, independent LGU review, corrections, reversible imports, tenant-safe reports and explicitly authorized aggregates.

## Automated checks

- `composer test`: **292 tests passed, 1,702 assertions**. This includes 99 Phase 4 cases and the retained 193 tests.
- Pint: passed across the repository.
- PHPStan level 7: passed with zero errors.
- `corepack pnpm check`: all 127 checked files formatted; no lint errors/warnings in 100 files.
- `corepack pnpm types:check`: passed.
- `corepack pnpm build`: succeeded; 2,371 modules transformed.
- Tests are guarded to require PostgreSQL discovernir_test in the testing environment. Application data was not used as fixtures.

Phase 4 tests cover definitions/version preservation; source provenance; zero/missing counts; calendar/date and integer validation; deduplication requirements; overlapping periods/origins/versions and contradictory sources; preview-only ingestion; stale previews; repeat uploads/commits; formula/header/encoding/MIME/file/row checks; transaction rollback; independent approval; stale version tokens; rejected and approved corrections; audit history; withdrawal/reversal; account deletion without evidence loss; cross-LGU/entity/correction constraints; revoked memberships; explicit sharing grants; expiry/revocation/geography changes; independent-city authority; reports with compatible units; non-additive distinct-person counts; missing-period completeness; and truncation safeguards.

## Browser verification

A compiled-production-asset browser run passed **17 checks**, using synthetic staff, reviewer and regional analyst accounts in discovernir_test:

- Role-aware navigation and source/dictionary screens.
- Invalid import blocks commit; valid preview commits and submits.
- Submitted counts stay out of approved reports.
- Foreign LGU observation access is denied.
- Independent reviewer approves three separate metric units.
- LGU reports exclude foreign provenance and withhold unique-visitor totals.
- Reporter drafts/submits a correction; approval replaces the reported value.
- Explicit reporting grant exposes approved compatible summaries without private source references.
- Mobile view at 390 × 844 has no page-wide horizontal overflow.
- Grant revocation immediately removes analyst summaries.
- Zero browser runtime exceptions.

Browser fixtures and task-created PHP/Chrome processes were cleaned up. Verification returned zero synthetic users and zero observations remaining in the test database. Local ignored QA artifacts include the browser result JSON and a mobile screenshot; no test accounts were installed in the application database.

## Migration and local installation

The new migration was rolled back and reapplied successfully against the empty isolated test database, including removal/recreation of its catalog ownership index.

Before local installation, a private PostgreSQL custom-format backup was created at `.local/backups/discover-nir-20261123-115406-e1380d.dump`. Archive inventory readability was verified with pg_restore; this is not a full restore rehearsal.

The migration `2026_11_23_112023_create_arrival_governance_tables` was applied to local discovernir on port 5433. MetricDefinitionSeeder installed **five definitions**. The application contains **zero seeded arrival observations**. Existing account, organization, geography and catalog counts were checked before/after and preserved. Administrator credentials and the owner's password-only authentication decision were not changed.

## Operation and limits

Select an eligible LGU or enterprise organization and open Tourism arrivals. LGU admins review submissions through Arrival review. Regional/provincial analysts receive only the approved LGU-wide figures covered by explicit current grants.

Read [arrival governance and CSV instructions](arrivals-data-governance.md), [ADR-004](adr/ADR-004-arrival-governance.md), and [the changed-file inventory](phase-4-changes.md).

Excel interchange uses CSV UTF-8, not native XLS/XLSX parsing. The bounded importer accepts 500 rows / 2 MB per file. Report requests cover at most five years and withhold totals/completeness when the 2,000-observation result limit is exceeded. Source/listing selectors show up to 500 records.

Official geography, pilot-office definition agreement, source evidence and agency-approved sharing authority remain external inputs. No real agency participation, regional unique-tourist figure, production deployment, booking, payment, forecasting or Phase 5 delivery is claimed.
