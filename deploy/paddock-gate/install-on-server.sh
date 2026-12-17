#!/usr/bin/env bash
# Run on EC2 as ubuntu (sudo for systemd). Does not touch other apps.
set -euo pipefail

SRC="${1:-/var/www/paddock-pms/deploy/paddock-gate}"
DEST=/var/www/paddock-gate

sudo mkdir -p "$DEST"
sudo cp "$SRC/server.mjs" "$DEST/"
sudo cp "$SRC/index.html" "$DEST/"
sudo chown -R ubuntu:ubuntu "$DEST"

if [[ ! -f "$DEST/.env" ]]; then
  echo "Create $DEST/.env with:"
  echo "  PADDOCK_SITE_PASSWORD=<site access code>"
  echo "  PADDOCK_GATE_SECRET=$(openssl rand -hex 16)"
  exit 1
fi

sudo cp "$SRC/paddock-gate.service" /etc/systemd/system/paddock-gate.service
sudo systemctl daemon-reload
sudo systemctl enable paddock-gate.service
sudo systemctl restart paddock-gate.service
sudo systemctl status paddock-gate.service --no-pager

curl -s -o /dev/null -w "verify:%{http_code}\n" http://127.0.0.1:9099/verify || true