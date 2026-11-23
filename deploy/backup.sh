#!/usr/bin/env bash
# Nightly PostgreSQL backup for Fuel. Keeps 14 days.
# Install: cp deploy/backup.sh /opt/fuel/backup.sh && chmod +x /opt/fuel/backup.sh
# Cron:    0 3 * * * /opt/fuel/backup.sh >> /var/log/fuel-backup.log 2>&1
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/fuel/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
COMPOSE_FILE="${COMPOSE_FILE:-/opt/fuel/docker-compose.prod.yml}"
DB_USER="${POSTGRES_USER:-fuel}"
DB_NAME="${POSTGRES_DB:-fuel}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y-%m-%d_%H%M%S)"
TARGET="$BACKUP_DIR/fuel_$STAMP.sql.gz"

docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists \
  | gzip > "$TARGET"

# Fail loudly on an empty dump instead of silently keeping a broken backup.
if [ ! -s "$TARGET" ]; then
  echo "ERROR: backup file is empty: $TARGET" >&2
  exit 1
fi

find "$BACKUP_DIR" -name 'fuel_*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
echo "ok: $TARGET ($(du -h "$TARGET" | cut -f1))"
