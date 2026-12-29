/**
 * Push David’s default 925 Elwood yard + 8 lots into storage_pms (shared live + local).
 * Run: pnpm --filter @paddockparking/api run yards:sync-elwood
 */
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

function stripId(row) {
  const { _id, __v, ...rest } = row;
  return rest;
}

loadEnvFile();
const dbUri = process.env.DB_URI?.trim();
if (!dbUri) {
  console.error('Set DB_URI in apps/api/.env');
  process.exit(1);
}

const elwoodMod = await import('../dist/yards/elwood-layout.js');
const seedMod = await import('../dist/data/seed.js');
const { ensureElwood925Layout, ELWOOD_925_ID } = elwoodMod;
const seedLots = seedMod.lots;

await mongoose.connect(storagePmsUri(dbUri));
if (mongoose.connection.db?.databaseName !== 'storage_pms') {
  console.error('Refusing: not storage_pms');
  process.exit(1);
}

const yards = (await mongoose.connection.collection('yards').find({}).toArray()).map(stripId);
const lots = (await mongoose.connection.collection('lots').find().toArray()).map(stripId);
const customers = (await mongoose.connection.collection('customers').find().toArray()).map(stripId);

const elwoodSeed = seedLots.filter((lot) => lot.propertyId === ELWOOD_925_ID);
const otherLots = lots.filter((lot) => lot.propertyId !== ELWOOD_925_ID);
const elwoodLotsMerged = elwoodSeed.map((seed) => {
  const prev = lots.find((lot) => lot.id === seed.id);
  return prev
    ? { ...seed, ...prev, propertyId: ELWOOD_925_ID, number: seed.number, lotType: 'acre', acres: 0.25 }
    : seed;
});

const state = {
  yards,
  lots: [...otherLots, ...elwoodLotsMerged],
  customers: customers.map((c) => ({ id: c.id, name: c.name, lotIds: c.lotIds ?? [], phone: c.phone, leaseStart: c.leaseStart, leaseEnd: c.leaseEnd })),
};

const merged = elwoodMod.ensureElwood925Layout(state);
const archived = elwoodMod.archiveDuplicateElwoodYards(state);
const mongoElwoodLots = lots.filter(
  (lot) => lot.propertyId === ELWOOD_925_ID && /^e925-P-/.test(lot.id),
);
const elwoodLots = elwoodLotsMerged;
const yard = state.yards.find((y) => y.id === ELWOOD_925_ID);
const lotsComplete =
  mongoElwoodLots.length === elwoodSeed.length &&
  elwoodSeed.every((seed) => mongoElwoodLots.some((lot) => lot.id === seed.id));
const changed = merged || archived > 0 || !lotsComplete;
if (!changed) {
  console.log('925 Elwood yard already on David layout rev — no changes.');
  await mongoose.disconnect();
  process.exit(0);
}

state.lots = [...otherLots, ...elwoodLots];

const session = await mongoose.startSession();
try {
  await session.withTransaction(async () => {
    const yCol = mongoose.connection.collection('yards');
    const lCol = mongoose.connection.collection('lots');
    await yCol.replaceOne({ id: ELWOOD_925_ID }, yard, { upsert: true, session });
    await lCol.deleteMany({ propertyId: ELWOOD_925_ID }, { session });
    if (elwoodLots.length) await lCol.insertMany(elwoodLots, { session });
  });
} finally {
  await session.endSession();
}

const archivedYards = state.yards.filter((y) => y.archived && y.id.startsWith('yard-'));
await mongoose.connection.collection('yards').bulkWrite(
  archivedYards.map((y) => ({
    replaceOne: { filter: { id: y.id }, replacement: y, upsert: true },
  })),
);

console.log(
  JSON.stringify({
    ok: true,
    yardId: ELWOOD_925_ID,
    parcelFt:
      yard.kind === 'picture'
        ? `outline ${(yard.outline ?? []).length}pt span ${Math.round(yard.span ?? 0)}`
        : `${yard.length}×${yard.width}`,
    spaces: (yard.spaces ?? []).length,
    lots: elwoodLots.length,
    layoutRev: yard.lease?.layoutRev,
    archivedDuplicates: archived,
  }),
);
await mongoose.disconnect();