#!/usr/bin/env bash
set -euo pipefail
APP="${1:-/var/www/paddock-pms}"
cd "$APP"
pm2 delete paddock-pms-web 2>/dev/null || true
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
pm2 list | grep paddock || true