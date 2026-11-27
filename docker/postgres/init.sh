#!/bin/sh
set -eu

# This runs only when the named PostgreSQL volume is first initialized.
# psql reads secrets from the container environment, never process arguments.
psql --username "$POSTGRES_USER" --dbname postgres --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_database APP_DATABASE
\getenv app_username APP_USERNAME
\getenv app_password APP_PASSWORD
SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L', :'app_username', :'app_password')
\gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'app_database', :'app_username')
\gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'app_database' || '_test', :'app_username')
\gexec
SQL
