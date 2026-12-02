# MongoDB (`storage_pms`)

## Isolation (WMS / FMS / other apps)

- Atlas **cluster** is shared; **database** is always `storage_pms` only (`dbName` + URI rewrite).
- On startup, `DatabaseScopeGuard` **exits** if the connection is not exactly `storage_pms`.
- No `dropDatabase`, no `useDb`, no cross-database ops.
- Writes are limited to PMS collection names listed in `db-uri.ts` (`PMS_COLLECTION_NAMES`).

## Layers

| Layer | Role |
| --- | --- |
| `persistence/entity-persistence.service.ts` | Load/save full app state across collections (transactions) |
| `persistence/entity-definitions.ts` | Collection names ↔ in-memory `RuntimeState` keys |
| `repositories/*.repository.ts` | Direct reads for services that move off `DataStoreService` |
| `schemas/app-runtime.schema.ts` | Legacy single-doc store; auto-migrated into collections on first boot |

## Collections

- `customers`, `lots`, `invoices`, `invoice_lines`, `payment_applications`
- `move_outs`, `email_logs`, `qb_sync_logs`, `support_logs`, `cancellations`
- `payments`, `collection_accounts`, `leases`, `bookings`, `certificates`
- `notifications`, `yards`, `vendors`
- `staff_user` (singleton), `ops_meta` (singleton)
- `app_runtime` (legacy; optional after migration)

Each row document uses business `id` as the unique key; other fields match `seed.ts` types (`strict: false` on identified schemas).

## Migration

```bash
pnpm --filter @paddockparking/api run db:migrate-entities
```

Or start the API with `DB_URI` set: if entity collections are empty and `app_runtime` exists, it migrates automatically on startup.