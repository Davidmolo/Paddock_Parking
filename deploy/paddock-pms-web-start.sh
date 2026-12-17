#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/paddock-pms
if [[ -f "$ROOT/deploy/apply-edge-config-on-server.sh" ]]; then
  bash "$ROOT/deploy/apply-edge-config-on-server.sh" "$ROOT" || echo "[paddock-pms-web] edge config sync skipped (check sudo/nginx)"
fi

cd "$ROOT/apps/web"
exec node ./node_modules/next/dist/bin/next start -p 3040 -H 127.0.0.1