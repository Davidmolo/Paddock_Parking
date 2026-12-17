#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/paddock-pms
if [[ -f "$ROOT/deploy/apply-edge-config-on-server.sh" ]]; then
  set +e
  bash "$ROOT/deploy/apply-edge-config-on-server.sh" "$ROOT"
  set -e
fi

cd "$ROOT/apps/web"
exec node ./node_modules/next/dist/bin/next start -p 3040 -H 127.0.0.1