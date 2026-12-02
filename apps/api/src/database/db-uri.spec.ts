import { describe, expect, it } from 'vitest';
import {
  PMS_DB_NAME,
  storagePmsMongoUri,
} from './db-uri.js';

describe('storagePmsMongoUri', () => {
  it('rewrites phoenix_wms to storage_pms', () => {
    const raw =
      'mongodb://user:pass@host1:27017,host2:27017/phoenix_wms?ssl=true&replicaSet=rs';
    expect(storagePmsMongoUri(raw)).toBe(
      `mongodb://user:pass@host1:27017,host2:27017/${PMS_DB_NAME}?ssl=true&replicaSet=rs`,
    );
  });

  it('leaves storage_pms unchanged', () => {
    const raw = `mongodb+srv://user:pass@cluster.mongodb.net/${PMS_DB_NAME}?retryWrites=true`;
    expect(storagePmsMongoUri(raw)).toBe(raw);
  });

  it('appends storage_pms when URI has no database path', () => {
    const raw = 'mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true';
    expect(storagePmsMongoUri(raw)).toBe(
      `mongodb+srv://user:pass@cluster.mongodb.net/${PMS_DB_NAME}?retryWrites=true`,
    );
  });
});