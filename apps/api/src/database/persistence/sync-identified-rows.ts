import type { ClientSession, Model } from 'mongoose';

type IdentifiedRow = { id: string };

export async function syncIdentifiedRows<T extends IdentifiedRow>(
  model: Model<T>,
  rows: T[],
  session?: ClientSession,
): Promise<void> {
  const ops = rows.map((row) => ({
    replaceOne: {
      filter: { id: row.id },
      replacement: row,
      upsert: true,
    },
  }));

  if (ops.length) {
    await model.bulkWrite(ops as never, { ordered: false, session });
  }

  const keepIds = rows.map((row) => row.id);
  if (keepIds.length === 0) {
    await model.deleteMany({}, { session });
    return;
  }
  await model.deleteMany({ id: { $nin: keepIds } }, { session });
}