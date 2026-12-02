import { Schema } from 'mongoose';

/** One MongoDB collection per domain row; `id` is the business primary key. */
export function identifiedEntitySchema(collection: string) {
  const schema = new Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
    },
    {
      collection,
      strict: false,
      versionKey: false,
      minimize: false,
    },
  );
  return schema;
}