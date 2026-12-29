import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
const id = process.argv[2] ?? 'yard-1795038937271';
await mongoose.connect(storagePmsUri(process.env.DB_URI.trim()));
const doc = await mongoose.connection.collection('yards').findOne({ id });
writeFileSync(resolve(process.cwd(), 'scripts', `_yard-${id}.json`), JSON.stringify(doc, null, 2));
console.log('wrote', id, 'spaces', doc?.spaces?.length, 'outline', doc?.outline?.length, 'kind', doc?.kind);
await mongoose.disconnect();