# Discover NIR

Laravel 13, React 19, Inertia 3, strict TypeScript and PostgreSQL 18, using Pest and pinned pnpm. Laravel owns routing, session authentication, authorization and data. React pages use Inertia and the existing Tailwind/shadcn-style component library.

## Current implementation phase

LGU Tourism offices apply from the landing page at `/register`. NIR Tourism approves the application and the LGU signs in on the registration page to manage its tourism spots. NIR Tourism administrators sign in at `/portal-nirtourism001`. Provincial onboarding and tourism enterprise approval are deferred. [LGU application workflow and setup](docs/lgu-office-applications.md)

**Phases 1–4: geographic/tenant foundation, administrative access, tourism catalogs and arrival governance.** The application includes a versioned PSGC import contract, organization onboarding, approved memberships, explicit organization switching, tenant policies, invitations, account suspension, role-aware portals and audit history. Phase 3 adds attraction/enterprise catalogs, independent LGU review, versioned publication, private processed photos, coordinates and an approved-only public API. Phase 4 adds a metric dictionary, provenance, validated CSV previews, duplicate reconciliation, independent arrival review, corrections, reversible imports and authorized reports. The official PSGC release file and approved pilot data are still external inputs.

**Authentication decision, 20 November 2026:** the owner requested removal of two-factor authentication. Login uses email/password or the existing optional passkeys; administrator access requires an approved membership. Two-factor enrollment, challenges and the privileged MFA requirement are removed. This supersedes the original specification's MFA requirement.

- [Authoritative product specification](docs/Discover-NIR-System-Specification.md)
- [Phase 0 audit and ordered implementation checklist](docs/phase-0-audit.md)
- [Architecture decision ADR-001](docs/adr/ADR-001-architecture-and-baseline.md)
- [Actual verification results and remaining limits](docs/phase-0-verification.md)
- [Development, Docker and backup operations](docs/operations.md)
- [Production deployment on DigitalOcean](docs/deployment-digitalocean.md)
- [Tenancy and access decision ADR-002](docs/adr/ADR-002-tenancy-and-membership-security.md)
- [PSGC import contract and missing-data dependency](docs/psgc-import.md)
- [Administrator and invitation manual](docs/administrator-manual.md)
- [Phase 1 verification](docs/phase-1-verification.md)
- [Phase 2 verification](docs/phase-2-verification.md)
- [Phase 1/2 changed files](docs/phase-1-2-changes.md)
- [Phase 3 verification](docs/phase-3-verification.md)
- [Versioned catalog decision ADR-003](docs/adr/ADR-003-versioned-tourism-catalog.md)
- [Public catalog API](docs/catalog-api.md)
- [Arrival dictionary, CSV contract and governance](docs/arrivals-data-governance.md)
- [Arrival architecture ADR-004](docs/adr/ADR-004-arrival-governance.md)
- [Phase 4 verification](docs/phase-4-verification.md)

The user approved Laravel 13/Inertia 3 in place of the older versions in the supplied standards. The architecture, Pest and pnpm follow those standards. Agent instructions remain local in the ignored RIp directory.

## Start on Windows

Install PHP 8.5 with pdo_pgsql, bcmath, intl and GD (JPEG/PNG/WebP), Composer, Node 24/Corepack and PostgreSQL 18. The repository pins pnpm 10.34.9; Corepack runs it without a global pnpm installation.

```powershell
composer setup
composer dev
```

Open **http://localhost:8001**. Setup preserves an existing .env and application key. Development starts this project's PostgreSQL instance, Laravel, a queue listener and Vite. Do not run a second copy of the development server on the same ports.

When `.local/activate.ps1` exists, `composer dev` loads it automatically so Laravel, the queue listener and Vite use the PHP runtime configured there. For other commands in a new PowerShell terminal, run `. .\.local\activate.ps1` if your default PHP does not meet the requirements. The development command prints the PHP version and executable it uses and requires PHP 8.4.1 or newer for the current locked dependencies.

Provision the first administrator with `php artisan nir:bootstrap-admin your-email@example.com --name="Your Name"`. The command prompts privately for the password. After importing the official NIR geography, run `php artisan nir:provision-nir-tourism your-email@example.com 1800000000` to enable LGU application review. Run `php artisan db:seed --class=CatalogCategorySeeder` to load the tourism spot categories.

PostgreSQL runs at **127.0.0.1:5433** with separate discovernir and discovernir_test databases. Credentials and database files are ignored by Git. Tests refuse to start with the application database as their target.

```powershell
composer db:status
composer db:stop
composer db:start
```

### Demand forecasting

Regional tourism admins can import verified archive CSVs from **Tourist Arrivals → Data Readiness → Monthly Weather Archive**. Upload separately for each LGU. Use `observation` for realized monthly rainfall and mean temperature and `forecast` for an archived forecast covering the full month. Use the same source name for compatible observations and forecasts, and use the archive's original issue time, availability time, reference, and revision time. Supply rainfall totals in millimeters, temperature in Celsius, and timestamps with a time zone. Leave missing or partial months out of the CSV. Importing a revision keeps the original version available for historical cutoffs.

Run `php artisan forecast:run` for an immediate current-month run. In production, run `php artisan schedule:run` every minute through the host scheduler. For local development, `php artisan schedule:work` can run in a separate terminal. The forecast command is scheduled daily at 00:15 Philippine time and uses the first instant of the target month as its cutoff. The admin registry records data and model versions, candidate predictions, and eligibility. Label test arrival sources as mock or synthetic in their source metadata so scheduled training excludes them. The LGU dashboard shows a seasonal prediction range for the current month when at least 10 cutoff-eligible historical errors are available. The empirical range targets 80% coverage and its reliability depends on the historical errors being representative.

## Checks and backups

```powershell
composer test
corepack pnpm check
corepack pnpm types:check
corepack pnpm build
composer db:backup
```

Pest runs the existing account flows plus baseline, import, tenant isolation, onboarding, invitation and administrative security checks against discovernir_test. PHP linting/analysis are included in composer test. Backups are private custom-format archives under .local/backups; the command checks archive readability, not full restoration. See the operations guide before recovery or production deployment.

## Layout

- app: backend models, requests, policies, actions/services and controllers
- routes/web.php: Inertia pages and session/CSRF-protected form routes
- resources/js/pages: feature pages, using the established lowercase folder convention
- resources/js/components and layouts: shared interface elements
- database/migrations, factories and seeders: versioned schema and synthetic fixtures
- tests: Pest and retained compatible class-based tests
- docs: product specification, audit, architecture and verification evidence

Commit composer.lock and pnpm-lock.yaml. Keep .env files, database dumps, uploads, agent configuration, vendor, node_modules and generated assets out of version control. Wayfinder regenerates frontend route helpers during dev/build.

Docker definitions cover development (`compose.yaml`) and production on a DigitalOcean Droplet (`compose.production.yaml`, see the deployment guide); CI builds and starts the production stack on every pull request. The Docker and native databases are separate. No official PSGC dataset, pilot organization, tourism statistics, trained model or production deployment is claimed.
