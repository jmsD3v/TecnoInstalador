#!/usr/bin/env bash
# Levanta Supabase local desde cero y genera el archivo de variables para la app.
# Uso: bash .claude/skills/verify/levantar-local.sh   (pide Docker corriendo)
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$SKILL_DIR/../../.." && pwd)"
WORK="${VERIFY_DIR:-/tmp/tecnoinstalador-verify}"
SUPABASE="pnpm dlx supabase@3.8.0"

docker info >/dev/null 2>&1 || { echo "Docker no está corriendo. Arrancalo y volvé a probar." >&2; exit 1; }

mkdir -p "$WORK"
cd "$WORK"
if [ ! -d supabase ]; then
  $SUPABASE init --yes >/dev/null
else
  $SUPABASE stop --no-backup >/dev/null 2>&1 || true
fi
rm -rf supabase/migrations
cp -r "$REPO/supabase/migrations" supabase/migrations

$SUPABASE start -x studio,imgproxy,edge-runtime,logflare,vector,realtime,postgres-meta,supavisor

DB_CONTAINER="$(docker ps --filter "name=supabase_db_$(basename "$WORK")" --format '{{.Names}}' | head -1)"
docker exec -i "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -q < "$SKILL_DIR/esquema-local.sql"

# Claves de demo que trae el CLI: iguales en cualquier máquina, solo sirven en local.
eval "$($SUPABASE status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
# Las vacías van a propósito: le ganan a un .env.local con claves reales.
cat > "$WORK/app.env" <<ENV
NEXT_PUBLIC_SUPABASE_URL=$API_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY
NEXT_PUBLIC_APP_URL=http://localhost:3100
RESEND_API_KEY=re_local_no_envia
MP_ACCESS_TOKEN=
MP_PLAN_PRO_MONTHLY=
MP_PLAN_PRO_ANNUAL=
MP_PLAN_PREMIUM_MONTHLY=
MP_PLAN_PREMIUM_ANNUAL=
MP_PRICE_PRO_MONTHLY=1000
MP_PRICE_PRO_ANNUAL=10000
MP_PRICE_PREMIUM_MONTHLY=2000
MP_PRICE_PREMIUM_ANNUAL=20000
CRON_SECRET=
SENTRY_AUTH_TOKEN=
NEXT_PUBLIC_SENTRY_DSN=
ENV
echo "Listo. Variables en $WORK/app.env"
