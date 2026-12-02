/**
 * One-time helper: copy local runtime-state.json into storage_pms (app_runtime collection).
 * Run from apps/api with DB_URI set: node scripts/migrate-runtime-to-mongo.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import mongoose from 'mongoose';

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

const stateFile =
  process.env.PADDOCK_STATE_FILE ??
  join(process.cwd(), 'data', 'runtime-state.json');

if (!existsSync(stateFile)) {
  console.error(`No runtime file at ${stateFile}`);
  process.exit(1);
}

const state = JSON.parse(readFileSync(stateFile, 'utf8'));
const uri = storagePmsUri(dbUri);

const PMS_DB = 'storage_pms';
await mongoose.connect(uri, { dbName: PMS_DB });
const connected = mongoose.connection.db?.databaseName;
if (connected !== PMS_DB) {
  console.error(
    `Refusing: connected to "${connected ?? '?'}". Only "${PMS_DB}" is allowed.`,
  );
  process.exit(1);
}
const col = mongoose.connection.collection('app_runtime');
await col.updateOne(
  { key: 'primary' },
  { $set: { key: 'primary', state, updatedAt: new Date() } },
  { upsert: true },
);
console.log('Migrated runtime state to storage_pms.app_runtime');
await mongoose.disconnect();