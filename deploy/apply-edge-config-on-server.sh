#!/usr/bin/env bash
# Sync paddock-gate HTML + nginx vhost from repo, then reload nginx.
set -euo pipefail

APP="${1:-/var/www/paddock-pms}"
NGINX_SITE=/etc/nginx/sites-available/paddock-pms

if [[ ! -f "$APP/deploy/nginx.paddock-pms.conf" ]]; then
  echo "missing $APP/deploy/nginx.paddock-pms.conf" >&2
  exit 1
fi

if [[ -f "$APP/deploy/paddock-gate/index.html" ]]; then
  sudo mkdir -p /var/www/paddock-gate
  sudo cp "$APP/deploy/paddock-gate/index.html" /var/www/paddock-gate/index.html
fi

sudo cp "$APP/deploy/nginx.paddock-pms.conf" "$NGINX_SITE"
sudo nginx -t
sudo systemctl reload nginx
echo "edge-config-applied"