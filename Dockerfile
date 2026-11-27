FROM php:8.5-cli-bookworm AS php-base

RUN apt-get update && apt-get install -y --no-install-recommends \
    libicu-dev libpq-dev libzip-dev libpng-dev libjpeg62-turbo-dev libwebp-dev unzip \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install bcmath gd intl pcntl pdo_pgsql zip \
    && rm -rf /var/lib/apt/lists/*
RUN printf 'memory_limit=512M\nupload_max_filesize=5M\npost_max_size=8M\nopcache.enable=0\n' > /usr/local/etc/php/conf.d/discover-nir.ini
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html

FROM php-base AS build
COPY --from=node:24-bookworm-slim /usr/local/ /usr/local/
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --prefer-dist --no-interaction --no-progress
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN corepack enable && corepack prepare pnpm@10.34.9 --activate \
    && pnpm install --frozen-lockfile
COPY . .
ARG VITE_APP_NAME=DiscoverNIR
ENV VITE_APP_NAME=${VITE_APP_NAME}
RUN composer dump-autoload --no-dev --optimize --no-scripts \
    && php artisan package:discover --ansi \
    && pnpm build \
    && rm -rf node_modules

# Development server only. Production requires a reviewed HTTPS/FPM deployment.
FROM php-base AS development
COPY --from=build --chown=www-data:www-data /var/www/html /var/www/html
RUN mkdir -p storage/app/private storage/app/public storage/logs \
    storage/framework/cache/data storage/framework/sessions storage/framework/views \
    && chown -R www-data:www-data storage bootstrap/cache
USER www-data
EXPOSE 8000
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
