# Production deployment on DigitalOcean

DiscoverNIR runs on one DigitalOcean Droplet with Docker Compose (`compose.production.yaml`). Caddy obtains and renews the HTTPS certificate automatically. Everything else stays on the internal Docker network.

| Service           | Image              | Role                                                                    |
| ----------------- | ------------------ | ----------------------------------------------------------------------- |
| `web`             | `discover-nir/web` | Caddy: HTTPS on ports 80/443, static assets, PHP and WebSocket proxying |
| `app`             | `discover-nir/app` | PHP-FPM running Laravel                                                 |
| `worker`          | `discover-nir/app` | Queue worker for the Redis queue (email, broadcasts)                    |
| `worker-database` | `discover-nir/app` | Drains jobs that fell back to the database queue while Redis was down   |
| `scheduler`       | `discover-nir/app` | `schedule:work`                                                         |
| `reverb`          | `discover-nir/app` | Laravel Reverb WebSocket server for live reservation updates            |
| `pgsql`           | `postgres:18`      | Database (volume `pgsql-data`)                                          |
| `redis`           | `redis:8-alpine`   | Cache and queue (volume `redis-data`)                                   |

Uploaded documents live in the `storage` volume; certificates in `caddy-data`. Logs go to `docker compose logs`.

## 1. Create the Droplet and DNS record

1. In DigitalOcean, create a Droplet: **Ubuntu 24.04 LTS**, Basic, **2 vCPU / 4 GB** recommended (2 GB works with `PHP_FPM_MAX_CHILDREN=4`). Add your SSH key and enable **Backups**.
2. In your DNS provider, create an **A record** for the site's domain (for example `nir.example.com`) pointing to the Droplet's IPv4 address. Caddy can only obtain the certificate once this resolves.
3. Optional: a DigitalOcean Cloud Firewall allowing inbound TCP 22, 80, 443 and UDP 443. The setup script also configures `ufw` the same way.

## 2. Prepare the server

```bash
ssh root@DROPLET_IP
git clone https://github.com/JonasParreno1994/discovernir.git /tmp/discovernir-setup
bash /tmp/discovernir-setup/scripts/server-setup.sh
rm -rf /tmp/discovernir-setup
exit
```

The script installs Docker Engine and Compose, adds 2 GB of swap, enables the firewall and creates a `deploy` user (with your SSH key) that can run Docker.

## 3. Configure and start the application

```bash
ssh deploy@DROPLET_IP
git clone https://github.com/JonasParreno1994/discovernir.git
cd discovernir
scripts/deploy.sh init
nano .env
```

`init` creates `.env` (mode 600) with generated values for `APP_KEY`, the database, PostgreSQL administrator and Redis passwords, and the Reverb keys. In `.env`, set:

- `APP_URL=https://nir.example.com` and `APP_DOMAIN=nir.example.com`
- `ACME_EMAIL` for Let's Encrypt notices
- `RESEND_API_KEY` and `MAIL_FROM_ADDRESS` (a domain verified in Resend)
- `PHP_FPM_MAX_CHILDREN=4` on a 2 GB Droplet

Then build and start everything:

```bash
scripts/deploy.sh
```

The first build takes several minutes. The script builds both images, starts PostgreSQL and Redis, runs migrations, starts the remaining services and waits until they are healthy. Open `https://nir.example.com/up` to confirm.

## 4. First-run data and administrator

Run these once, in order:

```bash
scripts/deploy.sh artisan db:seed --force
scripts/deploy.sh artisan nir:import-psgc database/data/geography/nir-psgc-2026-09-30.csv --release=2026-10-12 --source="https://psa.gov.ph/system/files/scd/PSGC-3Q-2026-Publication-Datafile.xlsx"
scripts/deploy.sh artisan nir:bootstrap-admin you@example.com --name="Your Name"
```

`db:seed` adds metric definitions and reference catalog categories; it creates no administrator while `NIR_ADMIN_EMAIL` is empty. `nir:bootstrap-admin` asks for the password without echoing it. Sign in, then enroll TOTP under Settings → Security. See the [administrator manual](administrator-manual.md) and [PSGC import](psgc-import.md).

## Updating

```bash
cd ~/discovernir
scripts/deploy.sh
```

This pulls `main` (fast-forward only), rebuilds, migrates and recreates the containers. Changes to `.env` also take effect through `scripts/deploy.sh deploy --no-pull`; configuration is cached when each container starts.

Rolling back: `git checkout <previous-commit>` then `scripts/deploy.sh deploy --no-pull`. Migrations are not rolled back automatically, so restore a backup if a migration changed data.

## Everyday commands

```bash
scripts/deploy.sh status              # containers and health
scripts/deploy.sh logs                # follow all logs
scripts/deploy.sh logs web            # one service: web, app, worker, reverb, pgsql, redis ...
scripts/deploy.sh artisan about       # any Artisan command
scripts/deploy.sh artisan queue:failed
scripts/deploy.sh down                # stop; volumes (data) are kept
```

## Backups and restore

```bash
scripts/deploy.sh backup
```

This writes `backups/database-<time>.dump` (PostgreSQL custom format) and `backups/storage-<time>.tar.gz` (uploaded documents). Copy them off the server, for example `scp deploy@DROPLET_IP:discovernir/backups/* .` or a DigitalOcean Spaces bucket. Droplet backups are a second layer, not a replacement.

Restore into a running stack:

```bash
docker compose -f compose.production.yaml exec -T pgsql pg_restore -U discovernir_admin -d discovernir --clean --if-exists --no-owner --role=discovernir < backups/database-<time>.dump
docker compose -f compose.production.yaml run --rm --no-deps -T --entrypoint tar app -xzf - -C /var/www/html/storage < backups/storage-<time>.tar.gz
scripts/deploy.sh deploy --no-pull
```

## Notes

- **Ports**: only Caddy publishes ports. Docker bypasses `ufw` for published ports, so never add `ports:` to `pgsql` or `redis`.
- **Live updates** need `REVERB_APP_KEY`; the key is compiled into the JavaScript bundle, so change it only together with a rebuild (`scripts/deploy.sh`). Without it, the site builds without live updates and pages poll.
- **Redis down**: cache and queue fall back to PostgreSQL automatically (see [ADR-006](adr/ADR-006-redis-and-live-updates.md)); `worker-database` processes jobs queued meanwhile.
- **Managed database**: to use DigitalOcean Managed PostgreSQL instead of the `pgsql` container, set `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` and `DB_SSLMODE=require`, remove those keys from the `x-php` environment block and the `pgsql` dependency in `compose.production.yaml`.
- **Cloudflare or a load balancer** in front of the Droplet changes how client IP addresses and HTTPS reach Laravel; configure trusted proxies before enabling one.
- **Memory**: each PHP-FPM worker may use up to 512 MB while processing photos. `PHP_FPM_MAX_CHILDREN` caps the number of workers; Redis is capped by `REDIS_MAXMEMORY`.

## Troubleshooting

| Symptom                             | Check                                                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Browser warns about the certificate | DNS must resolve to the Droplet and ports 80/443 must be open; see `scripts/deploy.sh logs web`.           |
| `502 Bad Gateway`                   | `scripts/deploy.sh status`; the `app` container must be healthy. Check `scripts/deploy.sh logs app`.       |
| Reservations do not update live     | `scripts/deploy.sh logs reverb`; the browser console shows the WebSocket to `wss://<domain>/app/...`.      |
| Emails are not sent                 | `scripts/deploy.sh logs worker` and `scripts/deploy.sh artisan queue:failed`; confirm the Resend settings. |
| `.env` changes have no effect       | Run `scripts/deploy.sh deploy --no-pull` so containers are recreated and configuration is cached again.    |
