#!/usr/bin/env bash
# Demo stack: Compose deps + migrate + idempotent seed + Web/API (T-132).
# Default `pnpm start` does NOT seed — use this for demos only.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export RUN_SEED=1
# Reuse infra/migrate from dev.sh, then seed before starting processes.
SKIP_DOCKER="${SKIP_DOCKER:-0}"
SKIP_MIGRATE="${SKIP_MIGRATE:-0}"
SKIP_MINIO="${SKIP_MINIO:-0}"
SKIP_S3_BUCKET="${SKIP_S3_BUCKET:-0}"

echo "==> Knowledge Base DEMO start (with seed)"
echo "    Web     http://localhost:3000"
echo "    Login   demo@example.com / demo-password-123"
echo

if [[ ! -f "$ROOT/.env" && -f "$ROOT/.env.example" ]]; then
  cp "$ROOT/.env.example" "$ROOT/.env"
  echo "==> Created .env from .env.example"
fi
if [[ ! -f "$ROOT/services/api/.env" && -f "$ROOT/services/api/.env.example" ]]; then
  cp "$ROOT/services/api/.env.example" "$ROOT/services/api/.env"
  echo "==> Created services/api/.env from .env.example"
fi

load_dotenv() {
  local file="$1"
  if [[ -f "$file" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$file"
    set +a
  fi
}

if [[ "$SKIP_DOCKER" != "1" ]]; then
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    COMPOSE_SERVICES=(postgres redis)
    if [[ "$SKIP_MINIO" != "1" ]]; then
      COMPOSE_SERVICES+=(minio)
    fi
    echo "==> Starting Compose: ${COMPOSE_SERVICES[*]}"
    docker compose up -d "${COMPOSE_SERVICES[@]}"

    echo "==> Waiting for Postgres..."
    for _ in $(seq 1 30); do
      if docker compose exec -T postgres pg_isready -U kb -d knowledge_base >/dev/null 2>&1; then
        break
      fi
      sleep 1
    done

    if [[ "$SKIP_MINIO" != "1" ]]; then
      echo "==> Waiting for object storage (MinIO/SILO)..."
      for _ in $(seq 1 30); do
        if curl -sf http://localhost:9000/minio/health/live >/dev/null 2>&1; then
          break
        fi
        sleep 1
      done
      if [[ "$SKIP_S3_BUCKET" != "1" ]]; then
        load_dotenv "$ROOT/.env"
        load_dotenv "$ROOT/services/api/.env"
        if [[ -n "${S3_ENDPOINT:-}" && -n "${S3_ACCESS_KEY:-}" && -n "${S3_SECRET_KEY:-}" ]]; then
          echo "==> Ensuring S3 bucket exists"
          pnpm s3:ensure-bucket || echo "==> warn: s3:ensure-bucket failed"
        fi
      fi
    fi
  else
    echo "==> Docker unavailable; skip infra (set DATABASE_URL yourself)"
  fi
else
  echo "==> SKIP_DOCKER=1; not starting Compose"
fi

if [[ ! -d "$ROOT/node_modules" ]]; then
  echo "==> pnpm install"
  pnpm install
fi

echo "==> Prisma generate"
pnpm db:generate

if [[ "$SKIP_MIGRATE" != "1" ]]; then
  echo "==> Prisma migrate deploy"
  pnpm --filter @kb/api exec prisma migrate deploy
else
  echo "==> SKIP_MIGRATE=1; skipping migrate"
fi

if [[ "${SKIP_SEED:-0}" != "1" ]]; then
  echo "==> Demo seed"
  pnpm db:seed
else
  echo "==> SKIP_SEED=1; skipping seed"
fi

echo "==> Starting Web + API (Ctrl+C stops both)"
exec pnpm -r --parallel --filter @kb/web --filter @kb/api run dev
