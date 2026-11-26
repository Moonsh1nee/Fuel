#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${FUEL_DEPLOY_DIR:-$SCRIPT_DIR}"
ENV_FILE="${FUEL_ENV_FILE:-$PROJECT_DIR/.env}"
COMPOSE_FILE="${COMPOSE_FILE:-$SCRIPT_DIR/docker-compose.prod.yml}"
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
[[ -r "$ENV_FILE" ]] || { echo 'Deployment env file is not readable' >&2; exit 1; }
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || { echo 'Invalid retention days' >&2; exit 1; }
COMPOSE=(docker compose --project-directory "$SCRIPT_DIR" --env-file "$ENV_FILE" -f "$COMPOSE_FILE")

mkdir -p -- "$BACKUP_DIR"
stamp="$(date -u +%Y-%m-%d_%H%M%S)"
temp="$(mktemp -- "$BACKUP_DIR/fuel_${stamp}_XXXXXXXX")"
target="$temp.dump"
trap 'rm -f -- "$temp"' EXIT
"${COMPOSE[@]}" exec -T postgres sh -eu -c \
  'exec pg_dump --format=custom --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' > "$temp"
[[ -s "$temp" ]] || { echo 'Backup is empty' >&2; exit 1; }
"${COMPOSE[@]}" exec -T postgres pg_restore --list < "$temp" > /dev/null
# Hard-link a complete archive into place without replacing a previous backup.
ln -- "$temp" "$target"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'fuel_*.dump' -mtime +"$RETENTION_DAYS" -delete
printf 'Backup complete: %s\n' "$target"
