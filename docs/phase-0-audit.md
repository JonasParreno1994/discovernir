# Phase 0: project audit and baseline

Audit date: 12 November 2026 (Europe/London)
Scope: the application at `C:/discovernir`, not the separate Discover Sipalay project.
Product authority: `docs/Discover-NIR-System-Specification.md`.
Engineering authority: the user-supplied `RIp` standards and skills.

## Outcome and scope

This is a clean Laravel React starter application. Reuse its account lifecycle, session authentication, Inertia integration, database migrations, UI components and existing tests. It contains no tourism modules to migrate. The user approved retaining Laravel 13/Inertia 3 and adopting Pest/pnpm. This work establishes Phase 0 only; geography, tenancy and tourism feature implementation have not started.

See [ADR-001](adr/ADR-001-architecture-and-baseline.md) for the accepted architecture and decision boundaries, and [operations](operations.md) for reproducible setup, Docker and backups.

## Installed inventory

| Area                   | Observed baseline                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------- |
| PHP                    | 8.5.11; PDO PostgreSQL driver enabled                                                   |
| Laravel                | 13.42.0                                                                                 |
| Server Inertia adapter | 3.7.0                                                                                   |
| React / React DOM      | 19.3.1                                                                                  |
| React Inertia adapter  | 3.11.0                                                                                  |
| TypeScript             | 5.9.3; strict and noImplicitAny enabled                                                 |
| Styling / components   | Tailwind 4.3.5; Radix/shadcn-style components                                           |
| Build                  | Vite Plus 1.4.0; Laravel Vite plugin 3.2.1; Wayfinder 0.1.23                            |
| Authentication         | Fortify 1.42.0; passkeys package 0.2.1; email verification; optional 2FA                |
| Database               | PostgreSQL 18.6; application role without superuser privileges                          |
| Test framework         | Pest 4.7.8 + Laravel plugin 4.1.0; PHPUnit 12.5.33 compatibility dependency             |
| JavaScript manager     | pnpm 10.34.9, pinned in package.json                                                    |
| PHP analysis           | Larastan 3.15.0; PHPStan level 7; Pint                                                  |
| JavaScript checks      | Existing Vite Plus formatter, type-aware linter and TypeScript checker                  |
| Git                    | Available; local repository status is recorded in verification below                    |
| Containers             | Docker is not installed on this workstation; template execution cannot be verified here |

Version strings are actual inventory, not evidence of production readiness. pnpm's Vite peer notices originate from the starter's `vite` alias to Vite Plus version 1.4.0; build and type checks determine local compatibility. No blanket peer-warning suppression was added.

## 1. Reusable modules

- Fortify registration, login/logout, reset, signed email verification, login throttling, passkeys and optional confirmed 2FA.
- Account profile, password, account deletion and appearance pages with validation and authenticated routes.
- Laravel session/CSRF web middleware; HttpOnly and SameSite=Lax session defaults. Secure cookies require HTTPS deployment configuration.
- React layouts, accessible UI primitives, form helpers, theme handling, flash toast support and generated Wayfinder routes.
- Five schema migrations: users/password resets/sessions, cache, queues, passkeys and 2FA columns. Preserve their history.
- User factory and the starter's account-flow feature tests. These test users are synthetic fixtures, not authorized LGU participants.
- Working PostgreSQL helper, separate test database, application key and local queue/cache/session configuration.
- Existing `/up` framework health endpoint. It checks application boot; direct database checks and migrations separately establish database availability.

## 2. Missing capabilities against the specification

| Capability                                                          | Current evidence                                          | Roadmap    |
| ------------------------------------------------------------------- | --------------------------------------------------------- | ---------- |
| Versioned geographic registry / PSA import                          | No geography schema or official CSV/XLSX in the workspace | Phase 1    |
| Organizations, approved memberships, active context                 | No tables, resolver, policies or role package             | Phase 1    |
| Independent Bacolod authority / reporting scopes                    | Not yet modeled                                           | Phase 1    |
| Account status, invitations, role-aware portals, audit trail        | Starter account flows only                                | Phase 2    |
| Attractions, enterprises, moderation, private tourism media         | Absent                                                    | Phase 3    |
| Arrival metric dictionary, provenance, review/imports               | Absent                                                    | Phase 4    |
| Regional directory, map, events, CMS, accessible branded portal     | Starter welcome/dashboard placeholders only               | Phase 5    |
| Recommendation, forecasting, explanation and evaluation pipelines   | No datasets, service, models or results                   | Phases 6-9 |
| Production hardening, measured performance, restore drill, handover | Development baseline only                                 | Phase 10   |

The specification's three-province/63-LGU coverage is a future architectural target. No release dataset was imported or validated in Phase 0, and no locality or organization is represented as onboarded.

## 3. Multi-tenant security risks

1. Authentication is not tenant authorization. The starter dashboard is open to verified users; no user is currently assigned an LGU or administrative role. Do not attach private tourism queries to this guard alone.
2. Open public registration must never create an approved government/enterprise membership or allow self-assigned roles. Membership approval and tenant switching must be server-validated and audited.
3. There are no scoped domain queries, ownership policies or cross-tenant denial tests yet. Phase 1 must enforce boundaries on detail reads, writes, route binding, search, joins, pagination, exports, files, aggregates and queued work.
4. Region/province reporting must use explicitly permitted aggregates and compatible metric units; geography does not imply edit authority over descendant LGUs.
5. Laravel's private local disk currently supports framework-signed storage routes. A signed URL alone does not establish future LGU ownership. Add authorization before exposing tourism/research uploads; use generated file names, validated MIME/size and private storage.
6. Default development debug mode and local session settings are unsuitable for a real-data production deployment. Configure HTTPS, secure cookies, headers, safe errors, registration/reset limits, privileged MFA and verified membership lifecycle at the appropriate phase.
7. The starter profile/security controllers retain direct account updates and Inertia 3 flash events. They are preserved to avoid unrelated refactoring. New domain writes must use per-operation Form Requests, policies and actions/services; shared tenant/auth/flash props belong in middleware.
8. The security test suite proves starter account behavior, not LGU isolation, de-identification, research permissions or production penetration resistance.

## 4. Migration and data risks

- The application database inventory contains only ten framework/account tables and zero users. No source tourism tables exist in this folder. No production dataset provenance or ethics approval is assumed.
- Do not import the other local application's database, reset this application's key, or perform destructive database migrations.
- Add new domain tables with forward-safe migrations. Stage any future non-null ownership constraint behind an explicit backfill/reconciliation plan; do not silently assign all old records to one LGU.
- Store PSGC values as strings and validate a version-stamped official import. Fixtures must be unmistakably synthetic and separate from actual registry records. Missing official data blocks real seeding, not implementation of an import contract.
- Keep geographic association and administrative authority separate. Do not infer roles, verification or reporting authority from a geographic parent.
- Preserve metric unit/grain/source/revision dimensions before storing or aggregating arrival counts.
- The default DatabaseSeeder creates a synthetic known-password test user. Do not run it against production. Normal setup applies migrations without seeding accounts.
- The pnpm migration replaces generated node_modules and the npm lock file, not application source. Pest executes the retained class tests and new Pest baseline checks.
- Native PostgreSQL lacks PostGIS binaries. Adding an extension in a migration before provisioning them would fail. Select and verify a compatible PostGIS deployment before geospatial queries.
- Docker uses its own volume and credentials; it does not mount or migrate the native PostgreSQL data directory.

## 5. Target architecture

`Web route -> authentication -> validated Form Request -> policy/active membership -> action or service -> scoped Eloquent transaction -> Inertia response or redirect with flash`.

Use a request-scoped organization context, explicit authorized data scopes and negative authorization tests. Keep the established lowercase frontend directory convention. Add feature-specific pages, typed props, loading/error/empty states and accessible forms. Keep private operational traffic on session/CSRF web routes. Add API boundaries only for justified external consumers or the later authenticated internal ML service.

Future model records must preserve dataset/model versions, temporal cutoffs, actual features, evaluated metrics, faithful explanations and uncertainty. No unapproved external AI service, synthetic-as-real result, or region-wide adoption claim is introduced by this baseline.

## 6. Ordered implementation checklist

1. Review this audit, ADR-001, setup checks and unresolved infrastructure limits.
2. Approve Phase 1 explicitly as required by the specification.
3. Define the PSA CSV import contract and acquire a stamped official release; document any unavailable release and retain synthetic contract fixtures separately.
4. Add geography and organization/membership migrations, factories and appropriate indexes without modifying existing auth history.
5. Implement active-organization resolution, approval/status rules and explicit Bacolod administration modeling.
6. Add policies and scoped reads/writes; prove LGU A cannot access LGU B, rejected memberships cannot switch context, and province/region roles have no implied edit privilege.
7. Add registry/onboarding Inertia screens and distinguish geographic coverage from actual participation.
8. Validate the real import's expected totals against its selected release; document exceptions and provenance instead of inventing records.
9. Complete the Phase 1 acceptance review before Phase 2. Follow later phases in order; do not add booking/payments or unsupported AI results.

## Verification and acceptance

Actual final commands, results and limitations are recorded in `docs/phase-0-verification.md`. A fresh remote clone and container runtime test cannot be claimed without running them. Native installation, isolated tests, build checks and health probes provide the baseline evidence available on this workstation.

## Gate for the next phase

The authoritative specification's master instruction says: "Work one phase at a time, starting with Phase 0" and "Stop after completing the requested phase and wait for approval to proceed to the next phase." Phase 1 is intentionally pending that review. This is a specification requirement, not an inferred skill approval rule.
