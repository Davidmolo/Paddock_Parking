import { existsSync, readFileSync } from 'node:fs';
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
await mongoose.connect(storagePmsUri(process.env.DB_URI.trim()));
const rows = await mongoose.connection
  .collection('yards')
  .find({
    $or: [
      { id: 'elwood-925' },
      { address: /925.*elwood/i },
      { name: /925|elwood/i },
      { fullName: /phoenix storage/i },
    ],
  })
  .toArray();
for (const y of rows) {
  const area = y.kind === 'picture' && y.outline?.length ? 'picture' : `${y.length}×${y.width}`;
  console.log(
    JSON.stringify({
      id: y.id,
      name: y.name,
      address: y.address,
      archived: y.archived,
      area,
      spaces: (y.spaces ?? []).length,
      rev: y.lease?.layoutRev,
    }),
  );
}
await mongoose.disconnect();