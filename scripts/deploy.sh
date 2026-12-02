#!/usr/bin/env bash
# Production operations for compose.production.yaml. Run from any directory on the server.
#
#   scripts/deploy.sh init              Create .env from .env.production.example with generated secrets
#   scripts/deploy.sh [deploy]          Pull, build, migrate and (re)start everything
#   scripts/deploy.sh deploy --no-pull  Same, without git pull (deploy the checked-out commit)
#   scripts/deploy.sh status            Show containers and their health
#   scripts/deploy.sh logs [service]    Follow logs (all services, or one: web, app, worker, reverb, ...)
#   scripts/deploy.sh artisan <args>    Run an Artisan command in the app container
#   scripts/deploy.sh backup            Write a database dump and an uploads archive to backups/
#   scripts/deploy.sh down              Stop everything (data volumes are kept)
set -euo pipefail

cd "$(dirname "$0")/.."

compose() {
    docker compose -f compose.production.yaml "$@"
}

env_value() {
    # First definition wins, as in Laravel; surrounding quotes are removed.
    grep -E "^$1=" .env 2>/dev/null | head -n 1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true
}

require_env() {
    if [ ! -f .env ]; then
        echo "No .env file. Run: scripts/deploy.sh init" >&2
        exit 1
    fi
    local missing=()
    for name in APP_KEY APP_URL APP_DOMAIN ACME_EMAIL DB_PASSWORD POSTGRES_ADMIN_PASSWORD REDIS_PASSWORD; do
        [ -n "$(env_value "$name")" ] || missing+=("$name")
    done
    if [ "$(env_value APP_DOMAIN)" = "nir.example.com" ]; then
        missing+=("APP_DOMAIN (still the example domain)")
    fi
    if [ ${#missing[@]} -gt 0 ]; then
        echo "Set these values in .env first: ${missing[*]}" >&2
        exit 1
    fi
}

random_hex() {
    openssl rand -hex "$1"
}

set_if_empty() {
    # Fills NAME= only when it has no value, so existing secrets are never replaced.
    if grep -qE "^$1=$" .env; then
        sed -i "s|^$1=$|$1=$2|" .env
    fi
}

cmd_init() {
    if [ -f .env ]; then
        echo ".env already exists; refusing to overwrite it." >&2
        exit 1
    fi
    cp .env.production.example .env
    chmod 600 .env
    set_if_empty APP_KEY "base64:$(openssl rand -base64 32)"
    set_if_empty DB_PASSWORD "$(random_hex 24)"
    set_if_empty POSTGRES_ADMIN_PASSWORD "$(random_hex 24)"
    set_if_empty REDIS_PASSWORD "$(random_hex 24)"
    set_if_empty REVERB_APP_ID "$((100000 + RANDOM % 900000))"
    set_if_empty REVERB_APP_KEY "$(random_hex 16)"
    set_if_empty REVERB_APP_SECRET "$(random_hex 32)"
    echo "Created .env with generated secrets."
    echo "Now edit it (nano .env) and set APP_URL, APP_DOMAIN, ACME_EMAIL and the mail settings."
}

cmd_deploy() {
    local pull=1
    for argument in "$@"; do
        case "$argument" in
            --no-pull) pull=0 ;;
            *) echo "Unknown option: $argument" >&2; exit 1 ;;
        esac
    done

    require_env
    if [ "$pull" -eq 1 ]; then
        git pull --ff-only
    fi

    echo "==> Building images for $(git rev-parse --short HEAD)"
    compose build --pull

    echo "==> Starting PostgreSQL and Redis"
    compose up -d --wait pgsql redis

    echo "==> Running migrations"
    compose run --rm app php artisan migrate --force

    echo "==> Starting the application"
    compose up -d --wait --remove-orphans

    docker image prune -f > /dev/null
    echo "==> Deployed. Health check: https://$(env_value APP_DOMAIN)/up"
}

cmd_backup() {
    require_env
    mkdir -p backups
    chmod 700 backups
    local stamp database
    stamp="$(date -u +%Y%m%dT%H%M%SZ)"
    database="$(env_value DB_DATABASE)"
    database="${database:-discovernir}"

    # Write to .partial names first so a failed run never leaves a file that looks complete.
    compose exec -T pgsql pg_dump -U discovernir_admin -d "$database" -Fc > "backups/database-$stamp.dump.partial"
    compose run --rm --no-deps -T --entrypoint tar app -czf - -C /var/www/html/storage app > "backups/storage-$stamp.tar.gz.partial"
    mv "backups/database-$stamp.dump.partial" "backups/database-$stamp.dump"
    mv "backups/storage-$stamp.tar.gz.partial" "backups/storage-$stamp.tar.gz"
    echo "Wrote backups/database-$stamp.dump and backups/storage-$stamp.tar.gz"
    echo "Copy them off the server; a Droplet backup alone is not an off-site copy."
}

command="${1:-deploy}"
[ $# -gt 0 ] && shift

case "$command" in
    init) cmd_init ;;
    deploy) cmd_deploy "$@" ;;
    status) compose ps ;;
    logs) compose logs -f --tail=200 "$@" ;;
    artisan) compose exec app php artisan "$@" ;;
    backup) cmd_backup ;;
    down) compose down ;;
    *)
        sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
        exit 1
        ;;
esac
