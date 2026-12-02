/**
 * Splits app_runtime (or local runtime-state.json) into per-entity collections in storage_pms.
 * Run: pnpm --filter @paddockparking/api run db:migrate-entities
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import mongoose from 'mongoose';

const COLLECTIONS = [
  ['customers', 'customers'],
  ['lots', 'lots'],
  ['invoices', 'invoices'],
  ['invoice_lines', 'invoiceLines'],
  ['payment_applications', 'paymentApplications'],
  ['move_outs', 'moveOuts'],
  ['email_logs', 'emailLogs'],
  ['qb_sync_logs', 'qbSyncLogs'],
  ['support_logs', 'supportLogs'],
  ['cancellations', 'cancellations'],
  ['payments', 'payments'],
  ['collection_accounts', 'collections'],
  ['leases', 'leases'],
  ['bookings', 'bookings'],
  ['certificates', 'certificates'],
  ['notifications', 'notifications'],
  ['yards', 'yards'],
  ['vendors', 'vendors'],
];

function loadEnvFile() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

function storagePmsUri(raw) {
  const trimmed = raw.trim();
  const q = trimmed.indexOf('?');
  const withoutQuery = q >= 0 ? trimmed.slice(0, q) : trimmed;
  const query = q >= 0 ? trimmed.slice(q) : '';
  const slash = withoutQuery.lastIndexOf('/');
  if (slash <= 0) return `${withoutQuery}/storage_pms${query}`;
  const tail = withoutQuery.slice(slash + 1);
  if (!tail || tail.includes('@') || tail.includes(':')) {
    return `${withoutQuery}/storage_pms${query}`;
  }
  return `${withoutQuery.slice(0, slash)}/storage_pms${query}`;
}

const PMS_DB = 'storage_pms';
const ALLOWED_COLLECTIONS = new Set([
  ...COLLECTIONS.map(([name]) => name),
  'staff_user',
  'ops_meta',
]);

function assertStoragePmsOnly() {
  const name = mongoose.connection.db?.databaseName;
  if (name !== PMS_DB) {
    console.error(
      `Refusing: connected to database "${name ?? '?'}". This script only runs on "${PMS_DB}" so WMS/FMS data stays untouched.`,
    );
    process.exit(1);
  }
}

async function syncRows(collection, rows, session) {
  if (!ALLOWED_COLLECTIONS.has(collection)) {
    throw new Error(`Blocked write outside PMS allowlist: ${collection}`);
  }
  const col = mongoose.connection.collection(collection);
  await col.deleteMany({}, { session });
  if (rows?.length) {
    await col.insertMany(rows, { session, ordered: false });
  }
}

loadEnvFile();
const dbUri = process.env.DB_URI?.trim();
if (!dbUri) {
  console.error('Set DB_URI in apps/api/.env first.');
  process.exit(1);
}

let state;
const stateFile =
  process.env.PADDOCK_STATE_FILE ??
  join(process.cwd(), 'data', 'runtime-state.json');

await mongoose.connect(storagePmsUri(dbUri), { dbName: PMS_DB });
assertStoragePmsOnly();

const blob = await mongoose.connection
  .collection('app_runtime')
  .findOne({ key: 'primary' });
if (blob?.state?.version === 1) {
  state = blob.state;
  console.log('Using app_runtime blob from MongoDB');
} else if (existsSync(stateFile)) {
  state = JSON.parse(readFileSync(stateFile, 'utf8'));
  console.log(`Using ${stateFile}`);
} else {
  console.error('No app_runtime document or runtime-state.json found.');
  process.exit(1);
}

const session = await mongoose.startSession();
await session.withTransaction(async () => {
  for (const [collection, key] of COLLECTIONS) {
    await syncRows(collection, state[key] ?? [], session);
  }
  await mongoose.connection
    .collection('staff_user')
    .replaceOne(
      { key: 'primary' },
      { key: 'primary', user: state.user },
      { upsert: true, session },
    );
  await mongoose.connection
    .collection('ops_meta')
    .replaceOne(
      { key: 'primary' },
      { key: 'primary', value: state.opsMeta ?? {} },
      { upsert: true, session },
    );
});

console.log('Migrated into storage_pms entity collections');
await mongoose.disconnect();