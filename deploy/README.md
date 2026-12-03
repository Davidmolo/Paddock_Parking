# Phoenix Storage Yards PMS — deploy (operators)

Same pattern as Phoenix WMS / FMS: nginx + PM2 on EC2, GitHub Actions deploy.

**Do not put passwords, API keys, or SSH keys in this file.**

## Target

| Item | Value |
| --- | --- |
| Staff host | `pms.phoenixstorageyards.com` (admin: `/login`, `/dashboard`, …) |
| Customer host | `www.phoenixstorageyards.com` (`/portal`, `/book`, …) |
| Legacy host | `pms.paddockparking.com` (older demo docs; same app pattern) |
| App root | `/var/www/paddock-pms` |
| PM2 apps | `paddock-pms-api` · `paddock-pms-web` |
| Local ports | API `4040` · Web `3040` |

## Routes

Fuelcap (FMS) sign-in is `https://…/auth/signin`. This app does not use that path. Staff sign in at `/login`.

| Host | What it is | Paths |
| --- | --- | --- |
| `pms.phoenixstorageyards.com` | Staff | `/login`, `/dashboard`, `/bookings`, `/customers`, `/collections`, `/leases`, `/lots`, `/invoices`, `/notifications`, `/properties`, `/compliance`, `/profile`, `/leads` |
| `www.phoenixstorageyards.com` | Customer website | `/` and `/book` (locations, spots, about, contact, services) |
| `www.phoenixstorageyards.com` | Customer portal | `/portal`, `/portal/invoices`, `/portal/lease`, `/portal/finish` |

Both hosts ask for the site access code before any page, the same way `pms.paddockparking.com` did. The code page is `/paddock-gate`. One code opens both hosts. The staff sign-in is still the separate admin login after that.

`/portal` and `/book` on the staff host send the browser to www. Staff paths on www send the browser to pms. FMS is a different app and is not changed by this file.

## DNS (Nadia — phoenixstorageyards.com)

Both names point at the **same** app server. Nginx uses `server_name` so staff and customer URLs can differ.

| Type | Host | Points to | Use |
| --- | --- | --- | --- |
| A | `pms` | `3.146.118.154` | Staff PMS — `https://pms.phoenixstorageyards.com` |
| A | `www` | `3.146.118.154` | Customer site + portal — `https://www.phoenixstorageyards.com`, `/portal`, `/book` |

Apex `phoenixstorageyards.com` stays on the main marketing site (unchanged).

On the server after DNS propagates:

- Enable nginx for **both** `pms.phoenixstorageyards.com` and `www.phoenixstorageyards.com` (two `server` blocks or one block with both names — same upstream ports `3040` / `4040`).
- `certbot --nginx -d pms.phoenixstorageyards.com -d www.phoenixstorageyards.com`
- Set API `APP_URL=https://www.phoenixstorageyards.com` so portal invites, invoice emails, and password links use `/portal` on **www**, not pms.

## One-time on the server

```bash
# SSH as deploy user, then:
sudo bash /path/to/cloned/repo/deploy/setup-server.sh
# or after first rsync/clone at /var/www/paddock-pms:
bash /var/www/paddock-pms/deploy/setup-server.sh

# Copy THIS project's vhost only. Do not edit the FMS nginx file.
sudo cp deploy/nginx.paddock-pms.conf /etc/nginx/sites-available/paddock-pms
sudo ln -sfn /etc/nginx/sites-available/paddock-pms /etc/nginx/sites-enabled/paddock-pms
sudo certbot --nginx -d pms.phoenixstorageyards.com -d www.phoenixstorageyards.com
sudo nginx -t && sudo systemctl reload nginx
```

## GitHub Actions secrets

Repo: `Davidmolo/Paddock_Parking` → Settings → Secrets → Actions:

| Secret | Meaning |
| --- | --- |
| `PADDOCK_PMS_HOST` | EC2 public IP or hostname |
| `PADDOCK_PMS_USER` | SSH user (e.g. `ubuntu`) |
| `PADDOCK_PMS_SSH_KEY` | Private key for that user |
| `PADDOCK_DB_URI` | MongoDB `storage_pms` connection string (deploy merges into server `apps/api/.env`) |
| `PADDOCK_JWT_SECRET` | Staff API JWT signing secret (required when `PADDOCK_DB_URI` is set) |
| `PADDOCK_QUICKBOOKS_CLIENT_ID` | Intuit app client id |
| `PADDOCK_QUICKBOOKS_CLIENT_SECRET` | Intuit app client secret |
| `PADDOCK_QUICKBOOKS_ENVIRONMENT` | `production` or `sandbox` |
| `PADDOCK_QUICKBOOKS_REDIRECT_URI` | `https://pms.phoenixstorageyards.com/api/quickbooks/callback` |
| `PADDOCK_QUICKBOOKS_SYNC_ENABLED` | `true` / `false` |
| `PADDOCK_QUICKBOOKS_PUSH_ENABLED` | `true` / `false` |
| `PADDOCK_QUICKBOOKS_SYNC_CRON` | e.g. `0 */6 * * *` |
| `PADDOCK_SMTP_HOST` / `PADDOCK_SMTP_PORT` / `PADDOCK_SMTP_USER` / `PADDOCK_SMTP_PASS` | Outbound mail |
| `PADDOCK_MAIL_FROM` | From header for notifications |
| `PADDOCK_OPS_DIGEST_EMAIL` | Ops digest recipient |
| `PADDOCK_S3_DOCUMENTS_BUCKET` | S3 bucket for Carl / customer PDFs (e.g. `phoenix-pms`) |
| `PADDOCK_AWS_REGION` | Bucket region (e.g. `us-east-2`) |
| `PADDOCK_AWS_ACCESS_KEY_ID` | IAM user key (omit on EC2 if instance role has S3) |
| `PADDOCK_AWS_SECRET_ACCESS_KEY` | IAM user secret (pair with key above) |
| `PADDOCK_S3_DOCUMENTS_PREFIX` | Optional object prefix inside bucket (empty = root) |

Trigger: push to `main`, or **Actions → Deploy Paddock PMS**.

## Manual reload

```bash
bash /var/www/paddock-pms/deploy/deploy.sh
```

## Carl data on production (Option 2)

Deploy does **not** copy `apps/api/data` or `apps/api/uploads`. After code deploy, from a machine with SSH to EC2:

```powershell
$env:PADDOCK_PMS_HOST = "3.146.118.154"
$env:PADDOCK_PMS_USER = "ubuntu"
$env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
.\deploy\sync-carl-prod.ps1
```

Or copy `runtime-state.json` and `uploads/carl/` via Instance Connect + `scp`. Stop `paddock-pms-api` before upload, start after.

## QuickBooks keys on production

Deploy does **not** copy `apps/api/.env`. After you have Intuit keys locally:

```powershell
$env:PADDOCK_PMS_HOST = "3.146.118.154"
$env:PADDOCK_PMS_USER = "ubuntu"
$env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
.\deploy\sync-quickbooks-env-prod.ps1
```

This merges `QUICKBOOKS_*` from your local `.env`, forces the production redirect URI, and reloads `paddock-pms-api`.
