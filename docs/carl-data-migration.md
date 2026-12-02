# Old Carl admin → Phoenix admin data

## What is “demo seed”?

**Demo seed** is **built-in sample data** in `apps/api/src/data/seed.ts`. It ships with the repo so the app works on a fresh install **before** any export from old Carl:

- Practice tenants (e.g. Golden Horn Transport) — ids `c1`–`c8`
- One **portal demo** login: `demo.portal@paddockparking.com` / `Portal123`
- Sample lots, invoices, and PDFs with fake names

That is **not** your live Carl tenants. It is only for training and UI smoke tests.

When you run the **Carl import**, real rows are written to `apps/api/data/runtime-state.json` (ids like `carl-c-4465` for Pulsar). The import scripts **replace** practice tenants and strip demo onboarding bookings. After import, the API shows **281 Carl customers + portal demo** (`c-portal-demo`), not Golden Horn / Chris Binder storylines.

## How the API loads data

| Source | What it is |
|--------|------------|
| `seed.ts` | Defaults baked into the codebase |
| `runtime-state.json` | Live copy on disk (your imports + staff edits in dev) |

On startup the API **merges** these. After a successful Carl import, **customers and lots** use Carl rows; **invoices / payments / aging** already preferred Carl when present.

## One-time migration (accurate production-like data)

1. **Stop the API** (so nothing overwrites `runtime-state.json` mid-import).

2. Put Carl export CSVs in `apps/api/data/carl-export/`  
   (`customers.csv`, `documents.csv`, `invoices.csv`, … — from David’s export process).

3. Run imports (from repo root):

   ```bash
   node apps/api/scripts/import-carl-customers.mjs
   node apps/api/scripts/import-carl-wiring.mjs
   ```

   The customers script also needs the browser scrape JSON paths configured at the top of that file (customer list + detail + document download URLs).

4. **Verify**

   - `apps/api/data/runtime-state.json` contains `carl-c-*` customers
   - Files exist under `apps/api/uploads/carl/` (e.g. `carl/4465/DL_front.jpg` for Photo ID)
   - Staff admin: `/customers` — search **Pulsar** → documents show real filenames and open correctly
   - `/lots` — occupancy matches Carl yards

5. **Start API** again. Do not delete `runtime-state.json` unless you intend to re-import.

## Accuracy checklist (documents)

- Photo ID should be the **real file name** (often `DL_front.jpg`), not `2 Photo ID.pdf`.
- The Nov 30 browser scrape used `file input → closest('div') → first <a>` and duplicated lease URLs on Photo ID rows. Accurate hrefs come from **each inline row’s** `tr` / `.form-row` link (`build-carl-scrape-eval.mjs` + logged-in admin).
- After a fresh admin scrape, run `node apps/api/scripts/rescrape-carl-documents.mjs <scrape-json> [...]` (API stopped). Dec 2026 scrape files: `cdp-response-Runtime.evaluate-2026-12-01T19-20-*-.json` under browser-logs.
- If a link 404s, the file was not downloaded — re-scrape signed URLs from old admin or copy the file into `uploads/carl/<carl-id>/`.

## Production (Mongo `storage_pms`)

The live API reads **customers, lots, invoices, leases, payments, collections, bookings, certificates**, and **staff_user / ops_meta** from MongoDB collections, not from `runtime-state.json` on every request. Treat `runtime-state.json` as the **authoritative snapshot** for one-time or disaster restore.

1. After local Carl import, push entities into Atlas:

   ```bash
   pnpm --filter @paddockparking/api run db:migrate-entities
   pnpm --filter @paddockparking/api run db:verify-carl
   ```

2. Copy **invoices + customer records (Mongo)** and **document files** (Photo ID, lease, ACH, insurance) to production:

   **Option A — GitHub (no SSH on your laptop):**

   ```powershell
   .\deploy\pack-carl-data.ps1
   gh release upload carl-data deploy-artifacts/carl-data.tgz --repo Davidmolo/Paddock_Parking --clobber
   ```

   Then in GitHub: **Actions → Sync Carl data to EC2 → Run workflow**.

   **Option B — SSH:**

   ```powershell
   $env:PADDOCK_PMS_SSH_KEY_FILE = "path\to\deploy-key.pem"
   .\deploy\sync-full-data-prod.ps1
   ```

   Both paths upload `runtime-state.json` and all of `uploads/carl/` (~690 PDFs/images), re-run `db:migrate-entities`, and verify **≥200 Carl customers** in Mongo.

3. If Mongo was empty on first deploy, the API may have written **demo seed** only. On next boot, if `data/runtime-state.json` on the server contains Carl rows, the API **re-imports** them into Mongo automatically.

Each GitHub deploy runs `db:verify-carl` so production cannot stay on demo-only data silently.