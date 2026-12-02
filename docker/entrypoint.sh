#!/bin/sh
set -eu

# Cache configuration, routes, views and events from this container's environment.
# A changed .env takes effect when the containers are recreated (scripts/deploy.sh).
if [ "${LARAVEL_OPTIMIZE:-true}" = "true" ]; then
    php artisan optimize --no-interaction
fi

exec "$@"
