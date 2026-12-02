# Development and backup operations

## Native Windows setup

Use PHP 8.5 with pdo_pgsql, bcmath, intl and GD (JPEG/PNG/WebP), Composer, Node 24/Corepack and PostgreSQL 18. The project pins pnpm 10.34.9. `corepack pnpm` invokes that pinned package manager; no global pnpm installation is required.

```powershell
composer setup
composer dev
```

Open http://localhost:8001. The local PostgreSQL helper manages only this project's instance on 127.0.0.1:5433. Setup copies the example only if needed, preserves an existing application key, creates the application/test databases, migrates without creating user accounts, installs from lock files and builds assets. Existing .env secrets must not be copied to another environment or committed.

```powershell
composer db:status
composer db:stop
composer db:start
```

The application role owns discovernir and discovernir_test without superuser privileges. Credentials and database files stay under ignored .env and .local paths. Use an isolated PostgreSQL instance for CI/tests; phpunit.xml forces the discovernir_test database.

After installation, provision an administrator through the hidden-password `nir:bootstrap-admin` command and enroll confirmed TOTP in Settings / Security. See [administrator operations](administrator-manual.md) and the [PSGC import contract](psgc-import.md). Migrations create no default users, government offices or geographic records. Invitation emails use encrypted after-commit queue jobs; configure the mail transport and supervise the worker before relying on real delivery.

## Email delivery

The application sends verification, password reset and invitation emails through [Resend](https://resend.com). Set these values in .env:

```dotenv
MAIL_MAILER=resend
RESEND_API_KEY=re_...
MAIL_FROM_ADDRESS="no-reply@your-verified-domain"
MAIL_FROM_NAME="${APP_NAME}"
APP_URL=https://your-public-site
```

The sender domain must be verified in Resend. Email links are built from APP_URL, so it must be the public address in production. Run `php artisan config:clear` after changing .env, then restart the web server and queue worker. Invitation emails are queued and send only while a queue worker runs. Use MAIL_MAILER=log locally to write emails to storage/logs instead of sending them.

Email design lives in resources/views/vendor/mail (layout and components), resources/views/vendor/notifications/email.blade.php (shared notification layout) and the discovernir.css theme. Verification and password reset wording is in app/Notifications/AccountEmails.php. Emails use the site name, tagline and uploaded logo from the landing page display settings; without an uploaded logo they use the compass mark in resources/images/email.

## Redis and live updates

Cache and queue use Redis and fall back to PostgreSQL while Redis is unreachable; sessions stay in PostgreSQL. Live reservation updates use the Laravel Reverb WebSocket server. See [ADR-006](adr/ADR-006-redis-and-live-updates.md).

On Windows, install [Memurai](https://www.memurai.com/) (Redis-compatible), which runs as a service on 127.0.0.1:6379. Then set:

```dotenv
CACHE_STORE=failover
QUEUE_CONNECTION=failover
REDIS_CLIENT=predis
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

Run `php artisan reverb:install` once. It generates the Reverb keys, adds the `REVERB_*` and `VITE_REVERB_*` values to .env and sets `BROADCAST_CONNECTION=reverb`. Run `php artisan config:clear`, then restart `composer dev`. It starts Reverb when the keys exist, a slow worker for jobs that fell back to the database queue, and warns when Redis is unreachable. Rebuild the frontend after changing `VITE_REVERB_*` values.

Production needs, in addition to the web server:

- Redis, reachable from the application and workers.
- `php artisan queue:work` (the failover connection, which reads from Redis) and `php artisan queue:work database --sleep=30`, both supervised.
- `php artisan reverb:start`, supervised, behind the HTTPS proxy so browsers connect with `wss`. Set `REVERB_HOST`, `REVERB_PORT` and `REVERB_SCHEME` to the public WebSocket address before building the frontend. Enable `REVERB_SCALING_ENABLED` when running more than one Reverb server; they share connections through Redis.
- `php artisan cache:clear` after deployments that change landing page defaults in config/landing-page.php.

Without Redis, set `CACHE_STORE=database` and `QUEUE_CONNECTION=database`. Without Reverb, leave `BROADCAST_CONNECTION=log`; the enterprise Offers page then polls every 30 seconds as before.

## Verification commands

```powershell
composer validate --strict
composer lint
composer test
corepack pnpm types:check
corepack pnpm lint
corepack pnpm format:check
corepack pnpm build
```

`composer test` includes Pint checking and PHP analysis, then runs Pest, which also executes the retained PHPUnit-style tests. `composer ci:check` runs frontend checks and the backend suite. CI uses its own PostgreSQL service and synthetic test data. Check `/up` for application health; it is not a substitute for checking the database, queue worker or scheduler.

## Docker development template

For production, use `compose.production.yaml` as described in [DigitalOcean deployment](deployment-digitalocean.md); this section covers the development template only. It builds locked PHP/frontend dependencies into an image and serves compiled assets; native Corepack/Vite is the hot-reload workflow.

Keep the ignored .env file. Set DB_DATABASE and DB_USERNAME to discovernir, provide DB_PASSWORD, and add a distinct generated POSTGRES_ADMIN_PASSWORD. The example contains no real credentials. Runtime environment injection supplies these values; .dockerignore excludes .env, local database files, uploads, logs and agent guidance from the build context.

Do not run native and Docker application servers on port 8001 simultaneously. Docker's PostgreSQL is internal to its network and uses a distinct named volume. Its first initialization creates a least-privilege app role and separate application/test databases; later password changes require an explicit database role rotation.

```powershell
docker compose -p discover-nir up -d --build pgsql app
docker compose -p discover-nir exec app php artisan migrate --force
docker compose -p discover-nir up -d worker scheduler
docker compose -p discover-nir ps
```

Migrations are explicit and never run automatically on container startup. After initialization, ordinary `docker compose -p discover-nir up -d --build` starts the services together. The worker and scheduler use the same image and database-backed queue/cache defaults. The template does not yet run Redis or Reverb, so live updates fall back to polling there.

```powershell
docker compose -p discover-nir down
```

Named database/upload volumes are retained. Do not add `-v` unless deliberately discarding an expendable environment. This image uses PHP's development server. The production target (PHP-FPM behind Caddy with TLS, supervised workers and Reverb) is in `compose.production.yaml`.

## Local PostgreSQL backups

Install pg_dump and pg_restore matching the database server major version. The script finds them on PATH or in installed Windows PostgreSQL directories. Set PG_BIN in .env if necessary.

```powershell
composer db:backup
```

This creates a custom-format archive in ignored .local/backups and validates its inventory with pg_restore --list. It reads resolved Laravel connection settings and passes credentials only in the child process environment. It never prints credentials or writes them to command arguments. Archives can contain personal data and must remain private.

Inventory verification is not a restoration drill. For a real recovery test, provision a separate empty disposable database, take its connection from an approved secret source, and run:

```text
pg_restore --no-owner --no-acl --exit-on-error --dbname=<isolated-restore-database> <archive.dump>
```

Never use the live application database as the restore target. Check schema, constraints and selected non-sensitive record counts before declaring recovery successful. Store encrypted off-host backups, define retention/recovery objectives and automate restoration tests before production. These operational controls and a real restore drill remain Phase 10 acceptance work.

## Research and deployment boundaries

No pilot LGU, official source dataset, organization approval or real trained model is provisioned in Phase 0. The starter DatabaseSeeder is synthetic development data with a known test password; do not seed it in production. No production data, user credentials or application key should enter source control, screenshots, build context or research exports.

## Phase 3 catalog runtime

Photo processing requires PHP GD with JPEG/PNG/WebP, bcmath and intl. The verified local PHP settings are memory_limit=512M, upload_max_filesize=5M and post_max_size=8M. The development Docker image includes these extensions/limits. Application validation still caps each file at 5 MB and ten photos per revision; bodies exceeding the server cap receive the safe 413 error screen.

A native PHP startup failure was reproduced with opcode caching enabled following extension changes. The local development installation now sets opcache.enable=0; the development Docker image matches it. A normal native login request was then verified against the actual public entrypoint. Production cache/process configuration requires its own deployment validation. The original local PHP configuration is privately backed up under .local/php-before-phase3.ini.

Restart existing Laravel/web/queue processes after the runtime changes. Keep the .env credentials and application key. The catalog disk is storage/app/catalog, private and outside the public storage symlink. Do not expose that directory through the web server.

To retry cleanup of photos belonging only to archived catalog records:

    php artisan nir:purge-catalog-media --dry-run
    php artisan nir:purge-catalog-media

See the [Phase 3 verification record](phase-3-verification.md), [catalog architecture decision](adr/ADR-003-versioned-tourism-catalog.md) and [public API contract](catalog-api.md). Official PSGC data and authorized offices/enterprises must be onboarded before recording real tourism listings.
