# Local dev — MongoDB + document storage (SSD)

Phoenix Storage Yards PMS keeps **operational data in MongoDB** (`storage_pms` only) and **customer document files on disk**. On this machine both live on the **D: SSD** (`d:\azfs\...`).

## 1. Environment files

| File | Purpose |
| --- | --- |
| `apps/api/.env` | API: MongoDB, JWT, uploads path, mail, QuickBooks |
| `apps/web/.env.local` | Browser → API URL (`NEXT_PUBLIC_API_URL`) |

Templates (safe to commit): `apps/api/.env.example`, `apps/web/.env.example`.

Copy or edit the gitignored files; do not commit secrets.

## 2. MongoDB (`DB_URI`)

- Database name is always **`storage_pms`**. The API rewrites the URI and **refuses** any other database (WMS/FMS stay isolated).
- Set `DB_URI` in `apps/api/.env` to your Atlas cluster connection string.
- Set `JWT_SECRET` whenever `DB_URI` is set.

Verify:

```powershell
cd d:\azfs\yardpilot
pnpm --filter @paddockparking/api run db:verify-carl
```

Optional one-time migrations (with API stopped):

```powershell
pnpm --filter @paddockparking/api run db:migrate-runtime
pnpm --filter @paddockparking/api run db:migrate-entities
```

If `DB_URI` is **empty**, the API falls back to JSON under `apps/api/data/` (local only).

For the same data as production, point `DB_URI` at the live Atlas `storage_pms` cluster (see `apps/api/.env`). Restart the API after pull; Elwood 925 inventory bootstraps on startup when the yard is still the default template.

## 3. Document files (`UPLOADS_DIR`)

Carl PDFs, COI uploads, and portal documents are served from disk, not GridFS.

- **`UPLOADS_DIR`** — absolute folder on the SSD (recommended outside the git repo).
- Default if unset: `apps/api/uploads` (still on D: when the repo is on `d:\azfs`).

Current local value:

```env
UPLOADS_DIR=D:\azfs\paddock-storage\uploads
```

First-time layout (copies existing repo uploads if the new folder is empty):

```powershell
.\apps\api\scripts\setup-local-storage.ps1
```

API and all Carl scripts read the same path via `UPLOADS_DIR`.

## 4. S3 (Carl old admin PDFs / images)

Carl import files (`carl/...` paths) should live in **your S3 bucket**, not only on disk.

In `apps/api/.env`:

```env
S3_DOCUMENTS_BUCKET=your-bucket-name
AWS_REGION=us-east-2
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
# S3_DOCUMENTS_PREFIX=paddock-pms/uploads
```

One-time upload from local SSD (after `setup-local-storage.ps1`):

```powershell
pnpm --filter @paddockparking/api run docs:sync-s3
```

Re-upload changed files: add `--force` on the script (`node scripts/sync-carl-uploads-to-s3.mjs --force`).

The API serves `/uploads/...` from local disk when present, otherwise streams from S3.

## 5. Run stack

```powershell
cd d:\azfs\yardpilot
pnpm install
pnpm --filter @paddockparking/api run build
pnpm --filter @paddockparking/api run start:dev
# second terminal:
pnpm --filter @paddockparking/web run dev
```

- Staff: http://localhost:3000/login  
- API health: http://localhost:4001 (see console on boot; Mongo must connect when `DB_URI` is set)

## 6. Checklist

- [ ] `apps/api/.env` — `DB_URI`, `JWT_SECRET`, `UPLOADS_DIR`
- [ ] `apps/api/.env` — `S3_DOCUMENTS_BUCKET` + AWS credentials (Carl docs)
- [ ] `apps/web/.env.local` — `NEXT_PUBLIC_API_URL=http://localhost:4001`
- [ ] `setup-local-storage.ps1` run once (or confirm `UPLOADS_DIR` has `carl/` trees)
- [ ] `db:verify-carl` succeeds
- [ ] `docs:sync-s3` completed (Carl PDFs on S3)
- [ ] GitHub secrets for deploy — see `docs/github-secrets-s3.md`

After this, feature work uses Mongo for state, SSD as cache, and S3 as the long-term document store.