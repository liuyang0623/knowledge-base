#!/usr/bin/env bash
# Backup Knowledge Base PostgreSQL to ./backups/*.sql.gz
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${BACKUP_DIR:-$ROOT/backups}"
mkdir -p "$OUT_DIR"

STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$OUT_DIR/knowledge_base_${STAMP}.sql.gz"

CONTAINER="${POSTGRES_CONTAINER:-knowledge-base-postgres-1}"
PGUSER="${POSTGRES_USER:-kb}"
PGDB="${POSTGRES_DB:-knowledge_base}"

if docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "Dumping via docker exec ($CONTAINER) → $OUT_FILE"
  docker exec "$CONTAINER" pg_dump -U "$PGUSER" -d "$PGDB" --clean --if-exists \
    | gzip -c > "$OUT_FILE"
else
  if [[ -z "${DATABASE_URL:-}" ]]; then
    echo "Container $CONTAINER not running and DATABASE_URL unset." >&2
    exit 1
  fi
  echo "Dumping via pg_dump (DATABASE_URL) → $OUT_FILE"
  pg_dump "$DATABASE_URL" --clean --if-exists | gzip -c > "$OUT_FILE"
fi

ls -lh "$OUT_FILE"
echo "Done."
