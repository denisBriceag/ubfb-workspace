#!/usr/bin/env bash

set -e

create_database() {
  local database_name="$1"
  local database_user="$2"
  local database_password="$3"

  echo "Creating role and database: ${database_name}"

  psql \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    --set=db_name="$database_name" \
    --set=db_user="$database_user" \
    --set=db_password="$database_password" <<'EOSQL'

SELECT format(
  'CREATE ROLE %I LOGIN PASSWORD %L',
  :'db_user',
  :'db_password'
)
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_roles
  WHERE rolname = :'db_user'
)
\gexec

SELECT format(
  'CREATE DATABASE %I OWNER %I',
  :'db_name',
  :'db_user'
)
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_database
  WHERE datname = :'db_name'
)
\gexec

EOSQL
}

create_database \
  "$KEYCLOAK_DB_NAME" \
  "$KEYCLOAK_DB_USER" \
  "$KEYCLOAK_DB_PASSWORD"

create_database \
  "$USERS_DB_NAME" \
  "$USERS_DB_USER" \
  "$USERS_DB_PASSWORD"

create_database \
  "$AUTH_DB_NAME" \
  "$AUTH_DB_USER" \
  "$AUTH_DB_PASSWORD"

echo "Database initialization completed."
