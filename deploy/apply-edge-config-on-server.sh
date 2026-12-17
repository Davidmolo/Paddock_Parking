#!/usr/bin/env bash
# TEMP: install /david-templates public path on paddock-phoenix (TLS). Delete snippet + include when David is done.
set -euo pipefail

APP="${1:-/var/www/paddock-pms}"
SNIPPET_NAME=paddock-david-templates.conf
SNIPPET_SRC="$APP/deploy/nginx-david-templates-snippet.conf"
PHOENIX_SITE=/etc/nginx/sites-enabled/paddock-phoenix

if [[ ! -f "$SNIPPET_SRC" ]]; then
  echo "missing $SNIPPET_SRC" >&2
  exit 1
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

sudo nginx -t
sudo systemctl reload nginx
echo "edge-config-applied"