# Phase 0 verification record

Date: 12 November 2026 (Europe/London).

## Actual command results

| Command or check                                                                             | Result                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventory: Laravel, Composer lock, installed frontend packages, routes, DB tables/extensions | Read actual installed versions and scoped application metadata; ten account/framework tables, zero users; no available PostGIS extension                                                |
| Composer update/install for Pest                                                             | Installed Pest 4.7.8 and Laravel plugin 4.1.0; compatible PHPUnit dependency is 12.5.33; retained Laravel 13.42.0/Inertia 3                                                             |
| corepack pnpm import                                                                         | Created pnpm-lock.yaml from the previous npm lock; npm lock removed after successful install                                                                                            |
| corepack pnpm install --frozen-lockfile                                                      | Passed with pnpm 10.34.9                                                                                                                                                                |
| composer lint                                                                                | Passed; formatted the backup helper and Pest bootstrap/tests                                                                                                                            |
| composer test                                                                                | Passed: 46 tests, 167 assertions; Pint and PHP analysis also passed                                                                                                                     |
| corepack pnpm check                                                                          | Passed: all 76 checked files formatted; no warnings/lint errors in 64 source files                                                                                                      |
| corepack pnpm types:check                                                                    | Passed                                                                                                                                                                                  |
| corepack pnpm build                                                                          | Passed; 2,328 modules transformed and assets generated                                                                                                                                  |
| composer validate --strict --no-interaction                                                  | Passed                                                                                                                                                                                  |
| composer db:backup                                                                           | Passed: private custom-format archive created; pg_restore --list could read it                                                                                                          |
| Symfony YAML parser on compose.yaml                                                          | Passed syntax parsing only; not Docker semantic/runtime validation                                                                                                                      |
| composer dev                                                                                 | Started project PostgreSQL, Laravel on port 8001, queue listener and pnpm/Vite                                                                                                          |
| HTTP /up with JSON Accept header                                                             | 200 and status up                                                                                                                                                                       |
| Inertia GET /login after version negotiation                                                 | 200, component auth/login, application name DiscoverNIR                                                                                                                                 |
| Vite serves the project's welcome.tsx                                                        | 200 with the expected DiscoverNIR content                                                                                                                                               |
| Existing .env SHA-256 compared before/after work                                             | Equal; existing application key and connection secrets preserved                                                                                                                        |
| Specification copy SHA-256 compared to RIp original                                          | Equal; copied verbatim                                                                                                                                                                  |
| Git initialization and check-ignore                                                          | Local main repository initialized; no baseline commit because Git author identity is not configured; .env, test env, .local backups, RIp, node_modules, vendor and build output ignored |

## Baseline test additions

The existing 42 tests remain. Four Pest cases prove isolated PostgreSQL boot, refusal of the application database as a test target, application health, and omission of passwords/tokens/2FA secrets from shared Inertia props. TestCase checks the resolved connection before database-refresh traits execute. These are baseline checks; no cross-LGU authorization claim is made before Phase 1.

## Installation issues resolved

- Windows interrupted one Composer archive download; retrying the cached lock-file install succeeded.
- Corepack verified pnpm but a project-local cache rename failed. The already-verified files were copied inside the ignored workspace cache; the ordinary user Corepack cache was also prepared and its pinned pnpm command verified.
- An existing project npm/Vite process held generated native binaries open during migration. Only that project's development process tree was stopped. pnpm installation and later build/dev checks passed.
- The first development probe ran before Vite had written public/hot. Rechecking after Vite reported ready passed. Temporary verification servers were stopped afterward.

## Non-blocking notices

The starter aliases vite to Vite Plus 1.4.0, so pnpm reports upstream Vite peer-version notices. No blanket peer suppression was introduced; the build, type checker and dev response checks passed. The starter's font plugin also reports that optional optimized fallback metrics need fontaine; fonts and assets build successfully without that optional package.

## Acceptance checklist

- [x] Clean-app versus legacy-fork decision documented; no legacy data copied.
- [x] Installed stack, reusable modules, gaps, risks and phase checklist documented.
- [x] User's Laravel 13/Inertia 3 exception and Pest/pnpm adoption recorded in ADR-001.
- [x] Existing account features and migration history preserved.
- [x] Isolated PostgreSQL tests, local DB connectivity, build and HTTP health verified.
- [x] Development commands, CI definitions, environment placeholders and private backups documented.
- [x] Docker development template includes app, database, worker and scheduler without secrets in image context.
- [x] Local Git baseline initialized and sensitive/generated/guidance paths excluded.
- [ ] Docker build/Compose service startup: unavailable because Docker is not installed here.
- [ ] Baseline commit: pending a configured Git author identity; no identity was invented.
- [ ] Fresh checkout install on another clean workstation or CI runner: not performed; no remote repository is configured.
- [ ] Full restore drill: not performed. Archive readability alone does not prove recovery.
- [ ] Browser-based accessibility/visual QA and production security/load/deployment checks: not performed.

No official PSGC dataset or pilot authorization is present. No geography, memberships, tourism records, AI service/model, research metrics, or production deployment was fabricated. Phase 1 requires the explicit next-phase approval specified in the product document. Production acceptance remains open for the unchecked items.
