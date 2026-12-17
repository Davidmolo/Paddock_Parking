#!/usr/bin/env bash
# Sync paddock-gate HTML + David templates nginx snippet on live TLS vhost (paddock-phoenix).
set -euo pipefail

APP="${1:-/var/www/paddock-pms}"
SNIPPET_NAME=paddock-david-templates.conf
SNIPPET_SRC="$APP/deploy/nginx-david-templates-snippet.conf"
PHOENIX_SITE=/etc/nginx/sites-enabled/paddock-phoenix

if [[ ! -f "$SNIPPET_SRC" ]]; then
  echo "missing $SNIPPET_SRC" >&2
  exit 1
fi

if [[ -f "$APP/deploy/paddock-gate/index.html" ]]; then
  sudo mkdir -p /var/www/paddock-gate
  sudo cp "$APP/deploy/paddock-gate/index.html" /var/www/paddock-gate/index.html
fi

sudo cp "$SNIPPET_SRC" "/etc/nginx/snippets/$SNIPPET_NAME"

if [[ -f "$PHOENIX_SITE" ]] && ! sudo grep -q "$SNIPPET_NAME" "$PHOENIX_SITE"; then
  sudo cp "$PHOENIX_SITE" "${PHOENIX_SITE}.bak.$(date +%Y%m%d%H%M%S)"
  sudo awk '
    /location @to_pms \{/ { block=1 }
    block && /^[[:space:]]*\}[[:space:]]*$/ && !done {
      print $0
      print ""
      print "    include /etc/nginx/snippets/'"$SNIPPET_NAME"';"
      done=1
      next
    }
    { print }
  ' "$PHOENIX_SITE" | sudo tee "${PHOENIX_SITE}.new" >/dev/null
  sudo mv "${PHOENIX_SITE}.new" "$PHOENIX_SITE"
fi

# Keep template in repo aligned for fresh installs (may not be the enabled vhost on EC2).
if [[ -f "$APP/deploy/nginx.paddock-pms.conf" ]]; then
  sudo cp "$APP/deploy/nginx.paddock-pms.conf" /etc/nginx/sites-available/paddock-pms
fi

sudo nginx -t
sudo systemctl reload nginx
echo "edge-config-applied"