# Live site 500 — quick recovery (EC2)

**Symptoms:** `https://pms.phoenixstorageyards.com/` and `https://www.phoenixstorageyards.com/` show **500** (nginx).  
`https://…/paddock-gate` may still show the password page (**200**), but **`/paddock-gate/login` returns 502** when the gate app is down.

**Cause:** Nginx checks **127.0.0.1:9099** on every page. If nothing listens there, you get **500** on `/` and **502** on gate login. PM2 (`paddock-pms-web` **3040**, `paddock-pms-api` **4040**) is separate and can be **online** while the gate is still down.

**`Unit paddock-gate.service not found`** means the gate was never installed on this server — install it once (below).

## Get on the server (keep SSH closed to the internet)

**Do not** open port **22** to `0.0.0.0/0`. That is correct for security.

Use **AWS Console** (whoever has IAM on the account — David/Nadia):

1. **EC2** → Instances → select **`3.146.118.154`** (or the Paddock instance).
2. **Connect** → **EC2 Instance Connect** → **Connect** (browser shell).  
   This does **not** require public SSH from your home IP.
3. Optional later: **Systems Manager → Session Manager** (no SSH port at all).

`ssh ubuntu@3.146.118.154` from a laptop will **fail** if the security group blocks 22 — that is expected.

## Check what is listening

```bash
ss -tlnp | grep -E '9099|3040|4040' || true
ls -la /var/www/paddock-gate 2>/dev/null || echo "no /var/www/paddock-gate yet"
```

## First-time: install the gate (port 9099)

After deploy/rsync, from the server (`/var/www/paddock-pms`):

```bash
sudo mkdir -p /var/www/paddock-gate
sudo chown ubuntu:ubuntu /var/www/paddock-gate
cat > /var/www/paddock-gate/.env <<'EOF'
PADDOCK_SITE_PASSWORD=YOUR_ACCESS_CODE_HERE
PADDOCK_GATE_SECRET=change-me-use-openssl-rand
EOF
chmod 600 /var/www/paddock-gate/.env
# Edit .env and set the real site access code (same one staff use today).

bash /var/www/paddock-pms/deploy/paddock-gate/install-on-server.sh
```

Uses `deploy/paddock-gate/server.mjs` + systemd `paddock-gate.service`. **Does not open SSH.**

## Restart app + gate (Instance Connect shell)

```bash
sudo systemctl restart paddock-gate.service   # after install
cd /var/www/paddock-pms
pm2 restart paddock-pms-api paddock-pms-web
pm2 save

curl -fsS http://127.0.0.1:4040/health && echo OK-api
curl -s -o /dev/null -w "web:%{http_code}\n" http://127.0.0.1:3040/
curl -s -o /dev/null -w "gate:%{http_code}\n" http://127.0.0.1:9099/verify
```

`gate:401` on `/verify` with no cookie is **OK** (service is up). `connection refused` is not.

Then test in the browser: `https://pms.phoenixstorageyards.com/` → gate page or app, not **500**.

**Logs if still broken:**

```bash
journalctl -u paddock-gate.service -n 50 --no-pager
pm2 logs paddock-pms-api --lines 40 --nostream
pm2 logs paddock-pms-web --lines 40 --nostream
sudo nginx -t && sudo systemctl reload nginx
```

## GitHub deploy without opening SSH to the world

Current deploy uses SSH from GitHub Actions. If port **22** is restricted:

- Use **SSM Run Command** or a **self-hosted runner** in the VPC (future), or  
- Allow **22 only from GitHub’s published [meta API `actions` IPs](https://api.github.com/meta)** for that region (narrow allow-list, not the whole internet).

Secrets in **Davidmolo/Paddock_Parking**: `PADDOCK_PMS_HOST`, `PADDOCK_PMS_USER`, `PADDOCK_PMS_SSH_KEY`.

Carl customer import data is **not** in deploy (`apps/api/data` and `uploads` are excluded). Production keeps its own data on the server.