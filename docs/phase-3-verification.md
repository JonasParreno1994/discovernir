# Phase 3 verification: attraction and enterprise catalogs

Date: 17 November 2026. Implementation and verification: 16–17 November 2026.

## Delivered behavior

Phase 3 only: organization-owned attraction and enterprise catalogs, categories, draft/review/publication lifecycle, private registration verification references, coordinates and bounding-box queries, licensed processed photos, source provenance, structured hours/fees/facilities/services, audit history, private Inertia dashboards and a read-only public listing API. Existing authentication, MFA, memberships and tenant isolation remain in use. No booking or payment functionality was added.

The implementation and its storage/authority choices are documented in [ADR-003](adr/ADR-003-versioned-tourism-catalog.md). The [API contract](catalog-api.md) records routes, bounds and privacy behavior. The [administrator manual](administrator-manual.md) explains category setup, author/reviewer roles and the publication workflow. The [change inventory](phase-3-changes.md) lists the implementation paths. Existing tourism catalog content did not exist to migrate; generic category reference seeding preserves existing names and activation.

## Automated checks

- composer validate --strict: passed.
- composer test: passed, **167 tests and 833 assertions**, including Pint and PHPStan level 7.
- The 71 additional Phase 3 cases cover CRUD; immutable approved snapshots; rejection/resubmission; independent reviewers including all draft contributors; stale edits/reviews; duplicate reservation of both draft and published names; Unicode normalization; categories/seeding; geographic/organization/role/membership/MFA isolation; structured input; photo MIME/extension/dimensions/size/rights/count; metadata stripping; private/public media access; archival cleanup; rollback; public filters/JSON errors; eager media loading; spatial index existence; and Inertia page-history behavior.
- Oversized HTTP bodies render the safe Inertia 413 screen. API error responses remain JSON even without an Accept header.
- corepack pnpm check and corepack pnpm types:check: passed.
- corepack pnpm build: passed, 2,368 modules.

Tests enforce the testing environment, pgsql driver and discovernir_test database before RefreshDatabase. The application database was never reset.

## Browser verification

Headless Chrome passed **55 recorded checkpoints with zero runtime/console errors**, using compiled assets and explicitly synthetic fixtures in discovernir_test. The exercise covered real password/TOTP login for an author and independent reviewer, selected membership changes, platform category creation, attraction and enterprise creation, private processed-photo upload/preview, submission, LGU approval, licensed public photo access, bbox GeoJSON, cross-LGU read denial, retained public content during pending enterprise edits, rejection, withdrawal, mobile layout and owner archival.

The browser exercise exposed a navigation issue after Inertia transitions: successful photo uploads returned to an earlier create page because AJAX page visits had not updated Laravel's saved return URL. Photo actions now redirect explicitly to their listing. Page-session middleware records Inertia navigation while excluding JSON ceremonies, media responses and prefetched pages. Regression tests cover both validation return URLs and photo/prefetch history isolation.

MFA and CSRF were preserved. The harness used separate synthetic MFA secrets and retained each authenticated user's own cookies when switching test personas. Preview checks accounted for lazy image loading. Checkpoint collection continued across harness adjustments; the final report has no failure or runtime error entries. Three private screenshots and the checkpoint JSON remain as ignored .local/phase3-* artifacts. The mobile screenshot was inspected at 390 × 844 with no document overflow.

A separate native PHP server returned the actual Inertia login component using the normal public entrypoint after the local runtime configuration was updated. Its log contained no startup error in that final check. The compiled QA server used a dedicated ignored media directory; the application's real photo storage was left empty.

## Migration and runtime verification

A private custom-format PostgreSQL backup was created and its archive inventory verified before the additive catalog migration. The migration ran successfully on discovernir, port 5433. Existing user, organization, membership and geographic counts were identical before/after, and the real .env SHA-256 remained unchanged. The product specification still matches the supplied RIp source.

The application contains six generic reference categories, zero attraction/enterprise listings and zero media records. No government office, business, destination, geography or tourism statistic was fabricated. Seeding those categories is idempotent and does not overwrite existing categories.

Local PHP GD was enabled with JPEG/PNG/WebP support. Runtime limits are memory_limit=512M, upload_max_filesize=5M and post_max_size=8M. A native startup error appeared while opcode caching was enabled after extension changes; disabling it at process startup resolved the error. Local development PHP now disables opcode caching, and the development Docker image has matching settings. The original PHP configuration was backed up privately under .local. No application-library dependency was added.

The dedicated QA browser/test servers were stopped and the generated credential file was removed. The final guarded regression run rebuilds/rolls back the test fixtures, removing the synthetic accounts. Existing development servers were not stopped. Restart long-running application/web/worker processes to load GD and the updated PHP limits.

## Phase 3 acceptance

- [x] Tenant-owned attraction and enterprise CRUD with server-derived organization/LGU scope.
- [x] Categories, provenance, coordinates, hours, facilities/services, dated decimal fees and operating/closure status.
- [x] Submission, independent LGU review, enterprise verification reference, rejection, publication, withdrawal and archival.
- [x] Pending edits never silently replace approved public content.
- [x] Private validated/re-encoded photos with credits, licensing and publication consent.
- [x] Searchable approved-only public listing API and bounded GeoJSON.
- [x] Audit/revision history, transactional writes and stale-edit protection.
- [x] CRUD, upload, authorization and cross-LGU isolation regression tests.
- [x] Browser checks, mobile inspection, administrator/API documentation and additive local migration.

## Remaining operational dependencies

Official PSGC import and authorized real pilot organizations/reviewers remain necessary before real content onboarding. Organization membership is an application authority rule, not evidence of external accreditation. Reviewers must check the source, location, fees and licensing.

Coordinates have range/pair validation and declared accuracy, not official polygon-boundary verification. Native PostgreSQL bbox queries do not provide PostGIS spherical distances. Raster re-encoding is not an antivirus service or automated rights verification.

Real SMTP/queue delivery, Docker startup, clean checkout on another runner, production TLS/load/retention checks, formal accessibility review and a full backup restore drill remain deployment work. Archive cleanup interrupted by a storage failure can be retried using nir:purge-catalog-media. None of these production checks is claimed by the local verification above.

**Phase 4 is not started.**
