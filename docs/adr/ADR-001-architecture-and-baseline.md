# ADR-001: Discover NIR architecture and baseline

Date: 12 November 2026
Status: Accepted architecture direction; Phase 0 verification is recorded separately.

## Context and decision authority

The product specification is `docs/Discover-NIR-System-Specification.md`. The user supplied the engineering standards in `RIp` and explicitly chose to retain Laravel 13/Inertia 3 while adopting the prescribed architecture, Pest and pnpm. This decision supersedes only the older Laravel/Inertia version defaults. Guidance files stay outside the versioned application through `.gitignore`.

## Decisions

1. Continue the clean application in this folder. No Discover Sipalay source, database, secrets or citizen records are imported. Preserve existing authentication, account settings, UI components, routes and migration history.
2. Use a single Laravel monolith with React, strict TypeScript, Inertia, Tailwind and shadcn-style components. Laravel owns identity, authorization, operational records and all writes. First-party requests use web routes, sessions and CSRF, not a parallel API or browser tokens.
3. Retain Laravel 13, Inertia 3 and the configured Vite Plus/Wayfinder tooling. Pin pnpm 10.34.9 through `packageManager`. Use Pest 4 with its Laravel plugin to preserve compatibility with the existing PHPUnit 12 tests. Existing class-based tests remain valid and new tests use Pest.
4. Use PostgreSQL 18. The native Windows instance stays on `127.0.0.1:5433`, with separate `discovernir` and `discovernir_test` databases. Application credentials remain in the existing ignored `.env`. Docker gets a separate named database volume and a separate administrative credential.
5. Use shared-schema tenancy in Phase 1: organizations and approved memberships, with a request-scoped active organization resolved from the authenticated session and revalidated on every request. Explicit scopes and policies must constrain both reads and writes. Model binding, pagination, aggregates, downloads and background jobs need the same boundaries. Never authorize from an arbitrary submitted organization/LGU ID.
6. A province/region relationship enables geographic reporting; it does not automatically grant editing authority. Model Bacolod's independent administrative authority separately from its geographic association. Store PSGC codes as strings with an import release and provenance record.
7. Add immutable-in-application audit events alongside sensitive membership and operational changes in subsequent phases. Thin controllers delegate validated, authorized operations to actions/services; multi-record operations use transactions. Models hold relationships, casts and scopes. Each ownable domain model needs a policy and factory.
8. Keep the existing lowercase frontend directory convention to avoid a broad rename and case-sensitive deployment failures. Add feature folders under `resources/js/pages`; use shared layouts/components and server-provided typed permissions. UI hiding never grants access.
9. Database-backed queues/cache/sessions are the working default. Redis is optional infrastructure; introducing it requires a measured need and tested fallback. (Superseded for cache and queue by [ADR-006](ADR-006-redis-and-live-updates.md); sessions remain database-backed.) Production worker supervision and scheduler operations remain explicit deployment concerns.
10. Python/FastAPI inference is a later internal boundary, not an external SaaS dependency. Laravel must authorize/de-identify exported features. Dataset versions, chronological splits, model versions, real evaluations, explanations and uncertainty belong in research records. No AI calls, training, forecasts or fabricated results are part of Phase 0.
11. PostGIS, geographic data imports, Leaflet, CMS and tourism domain schemas are deferred to their roadmap phases. Native PostgreSQL currently has no available PostGIS extension. Do not generate real PSGC identifiers, assume organizations are verified, or present geographic capacity as onboarding.
12. The initial pilot scope is unassigned. It depends on actual LGU authorization, data availability and research/ethics approval. No agency sponsorship, deployment, study participant or data-sharing approval is inferred.

## Consequences

The existing working scaffold remains usable while tenant authorization is built before private tourism records. No runtime production database or application key is replaced. The Docker template is development infrastructure, not a verified production deployment. A production web server, TLS, private upload authorization, monitoring, retention, backup restoration and model governance require later review.

## Review gate

Complete and review `docs/phase-0-audit.md` before Phase 1. Phase 1 must prove cross-LGU denial using explicitly synthetic fixtures, define a validated versioned PSA import contract, and distinguish coverage from actual participating organizations. The product specification requires a separate approval before starting the next phase.
