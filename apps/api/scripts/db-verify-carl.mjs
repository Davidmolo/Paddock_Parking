/**
 * Ensures storage_pms has Carl import data (not demo-only).
 * Run: pnpm --filter @paddockparking/api run db:verify-carl
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';

const MIN_CARL_CUSTOMERS = 200;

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

loadEnvFile();
const dbUri = process.env.DB_URI?.trim();
if (!dbUri) {
  console.error('Set DB_URI in apps/api/.env first.');
  process.exit(1);
}

await mongoose.connect(storagePmsUri(dbUri), { dbName: 'storage_pms' });
const customers = await mongoose.connection.collection('customers').find({}).toArray();
const carl = customers.filter((row) => String(row.id).startsWith('carl-c-'));
const lots = await mongoose.connection.collection('lots').estimatedDocumentCount();
const invoices = await mongoose.connection.collection('invoices').estimatedDocumentCount();

console.log(
  JSON.stringify({
    customers: customers.length,
    carlCustomers: carl.length,
    lots,
    invoices,
  }),
);

await mongoose.disconnect();

if (carl.length < MIN_CARL_CUSTOMERS) {
  console.error(
    `Carl data missing in Mongo (expected >= ${MIN_CARL_CUSTOMERS} carl-c-* customers). ` +
      'Run: pnpm --filter @paddockparking/api run db:migrate-entities from apps/api/data/runtime-state.json',
  );
  process.exit(1);
}