# syntax=docker/dockerfile:1

# Targets:
#   development  PHP's built-in server for compose.yaml (local only).
#   production   PHP-FPM for the app, queue workers, scheduler and Reverb (compose.production.yaml).
#   web          Caddy: HTTPS, static assets, PHP through FastCGI and the Reverb WebSocket.

FROM php:8.5-fpm-bookworm AS php-base

# Build the extensions, then keep only the shared libraries they link against.
RUN set -eux; \
    savedAptMark="$(apt-mark showmanual)"; \
    apt-get update; \
    apt-get install -y --no-install-recommends libicu-dev libpq-dev libzip-dev libpng-dev libjpeg62-turbo-dev libwebp-dev; \
    docker-php-ext-configure gd --with-jpeg --with-webp; \
    docker-php-ext-install -j"$(nproc)" bcmath gd intl pcntl pdo_pgsql zip; \
    apt-mark auto '.*' > /dev/null; \
    [ -z "$savedAptMark" ] || apt-mark manual $savedAptMark > /dev/null; \
    find /usr/local -type f -executable -exec ldd '{}' ';' 2>/dev/null \
        | awk '/=>/ { so = $(NF-1); if (index(so, "/usr/local/") == 1) { next }; gsub("^/(usr/)?", "", so); printf "*%s\n", so }' \
        | sort -u | xargs -r dpkg-query --search | cut -d: -f1 | sort -u | xargs -r apt-mark manual; \
    apt-get purge -y --auto-remove -o APT::AutoRemove::RecommendsImportant=false; \
    rm -rf /var/lib/apt/lists/*; \
    php -m | grep -q -i 'zend opcache'
WORKDIR /var/www/html

FROM php-base AS build
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
COPY --from=node:24-bookworm-slim /usr/local/ /usr/local/
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --no-progress
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
# The node image's yarn links point into /opt, which is not copied; remove them.
RUN rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg \
    && corepack enable pnpm && corepack prepare pnpm@10.34.9 --activate \
    && pnpm install --frozen-lockfile
COPY . .
# Vite inlines these into the JavaScript bundle. The Reverb key is public by design;
# leave it empty to build without live updates (pages fall back to polling).
ARG VITE_APP_NAME=DiscoverNIR
ARG VITE_REVERB_APP_KEY=
ARG VITE_REVERB_HOST=
ARG VITE_REVERB_PORT=443
ARG VITE_REVERB_SCHEME=https
ENV VITE_APP_NAME=${VITE_APP_NAME} \
    VITE_REVERB_APP_KEY=${VITE_REVERB_APP_KEY} \
    VITE_REVERB_HOST=${VITE_REVERB_HOST} \
    VITE_REVERB_PORT=${VITE_REVERB_PORT} \
    VITE_REVERB_SCHEME=${VITE_REVERB_SCHEME}
RUN composer dump-autoload --no-dev --optimize --no-scripts \
    && php artisan package:discover --ansi \
    && pnpm build \
    && rm -rf node_modules

# Development server only; use the production target for deployments.
FROM php-base AS development
RUN printf 'memory_limit=512M\nupload_max_filesize=5M\npost_max_size=8M\nopcache.enable=0\n' > /usr/local/etc/php/conf.d/discover-nir.ini
COPY --from=build --chown=www-data:www-data /var/www/html /var/www/html
RUN mkdir -p storage/app/private storage/app/public storage/logs \
    storage/framework/cache/data storage/framework/sessions storage/framework/views \
    && chown -R www-data:www-data storage bootstrap/cache
USER www-data
EXPOSE 8000
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]

FROM php-base AS production
RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php/production.ini /usr/local/etc/php/conf.d/zz-discover-nir.ini
COPY docker/php/fpm-pool.conf /usr/local/etc/php-fpm.d/zz-discover-nir.conf
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/discover-nir-entrypoint
COPY --from=build --chown=www-data:www-data /var/www/html /var/www/html
# www-data's home is /var/www; Tinker (PsySH) needs a writable config directory there.
RUN mkdir -p storage/app/private storage/app/public storage/logs \
    storage/framework/cache/data storage/framework/sessions storage/framework/views \
    && chown -R www-data:www-data storage bootstrap/cache \
    && install -d -o www-data -g www-data /var/www/.config
# Workers per container; each may use up to memory_limit (512 MB) while processing photos.
ENV PHP_FPM_MAX_CHILDREN=8
USER www-data
EXPOSE 9000
ENTRYPOINT ["discover-nir-entrypoint"]
CMD ["php-fpm"]

FROM caddy:2-alpine AS web
COPY docker/caddy/Caddyfile /etc/caddy/Caddyfile
# Caddy serves these files directly and sends PHP requests to the app container,
# which has the same files at the same path.
COPY --from=build /var/www/html/public /var/www/html/public
