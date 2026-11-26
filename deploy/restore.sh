#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${FUEL_DEPLOY_DIR:-$SCRIPT_DIR}"
ENV_FILE="${FUEL_ENV_FILE:-$PROJECT_DIR/.env}"
COMPOSE_FILE="${COMPOSE_FILE:-$SCRIPT_DIR/docker-compose.prod.yml}"
ARCHIVE="${1:?Usage: restore.sh archive.dump new_database_name}"
TARGET_DB="${2:?A new database name is required}"
[[ "$TARGET_DB" =~ ^fuel_restore_[a-zA-Z0-9_]+$ && ${#TARGET_DB} -le 63 ]] || {
  echo 'Use a NEW fuel_restore_* database name (up to 63 ASCII characters)' >&2
  exit 1
}
[[ -f "$ARCHIVE" && -s "$ARCHIVE" && -r "$ENV_FILE" ]] || { echo 'Archive or deployment environment missing' >&2; exit 1; }
COMPOSE=(docker compose --project-directory "$SCRIPT_DIR" --env-file "$ENV_FILE" -f "$COMPOSE_FILE")

"${COMPOSE[@]}" exec -T postgres pg_restore --list < "$ARCHIVE" > /dev/null
# If the database exists, createdb fails before the restore starts.
"${COMPOSE[@]}" exec -T postgres sh -eu -c \
  'exec createdb --username="$POSTGRES_USER" --template=template0 -- "$1"' sh "$TARGET_DB"
"${COMPOSE[@]}" exec -T postgres sh -eu -c \
  'exec pg_restore --username="$POSTGRES_USER" --dbname="$1" --single-transaction --exit-on-error --no-owner' \
  sh "$TARGET_DB" < "$ARCHIVE"
"${COMPOSE[@]}" exec -T postgres sh -eu -c \
  'exec psql -X --username="$POSTGRES_USER" --dbname="$1" -v ON_ERROR_STOP=1' sh "$TARGET_DB" <<'SQL'
SELECT count(*) AS users FROM "User";
SQL
printf 'Restored into isolated database: %s\n' "$TARGET_DB"
