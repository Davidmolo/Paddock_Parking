# QuickBooks OAuth (Intuit)

## Redirect URI must match exactly

Intuit rejects connect when `redirect_uri` in the authorize request is not listed on the app **Keys** tab (character-for-character).

1. Open **Settings → QuickBooks** in staff PMS and copy the **Redirect URI** line (or call `GET /api/quickbooks/status` and read `redirectUri`).
2. In [Intuit Developer](https://developer.intuit.com/) → your app → **Keys & OAuth** → **Redirect URIs**, add that value.

### Production (PMS behind nginx `/api/`)

```text
https://pms.phoenixstorageyards.com/api/quickbooks/callback
```

On the server `apps/api/.env`:

```env
STAFF_WEB_URL=https://pms.phoenixstorageyards.com
QUICKBOOKS_REDIRECT_URI=https://pms.phoenixstorageyards.com/api/quickbooks/callback
QUICKBOOKS_CLIENT_ID=...
QUICKBOOKS_CLIENT_SECRET=...
QUICKBOOKS_ENVIRONMENT=sandbox
```

Reload API: `pm2 reload paddock-pms-api`. Nginx must allow this path **without** the paddock gate (`location = /api/quickbooks/callback` in `deploy/nginx.paddock-pms.conf`).

### Local dev

```text
http://localhost:4001/quickbooks/callback
```

Use the same port as `PORT` in `apps/api/.env`. Register that URI in the Intuit **Development** keys.

## After connect

Intuit returns to the API callback; staff are redirected to **Settings** with a success or error message.

## One QuickBooks company per land

Each **live land** in PMS (catalog yards plus any custom yards saved in runtime state) has its own row under **Settings → QuickBooks**. Staff use **Connect** on that row and sign in to the matching Intuit company. OAuth stores `propertyId` with the realm id; invoice **sync** and **push** use that yard’s connection only.

- Catalog lands: set `quickBooksCompany` in `apps/api/src/data/property-catalog.ts` (same file as `shortName` / address).
- Custom yards: the **COI additional insured** / lease entity name is used as the QuickBooks label when there is no catalog row.

## Invoice sync (two-way)

- **Sync from QB** — pulls invoice register, balances, and paid status (also runs on schedule).
- **Push pending to QB** — creates QuickBooks invoices for local charges that do not have a `quickbooksId` yet.
- **PATCH `/invoices/:id`** — updates due date / amount on a linked invoice and pushes the change to QuickBooks.
- **Disconnect** — **Settings → QuickBooks** only (not on the invoice page).

Optional push kill-switch:

```env
QUICKBOOKS_PUSH_ENABLED=true
```

Auto sync (optional, default on):

```env
QUICKBOOKS_SYNC_ENABLED=true
QUICKBOOKS_SYNC_CRON=0 */6 * * *
```

The cron expression uses the minute field only (`*/N` → every N minutes).