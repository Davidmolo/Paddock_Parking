/** Phoenix Storage PMS — always targets the `storage_pms` database on the shared Atlas cluster. */

import type { Connection } from 'mongoose';

export const PMS_DB_NAME = 'storage_pms';

/** Collections this app is allowed to write (within {@link PMS_DB_NAME} only). */
export const PMS_COLLECTION_NAMES = new Set([
  'customers',
  'lots',
  'invoices',
  'invoice_lines',
  'payment_applications',
  'move_outs',
  'email_logs',
  'qb_sync_logs',
  'support_logs',
  'cancellations',
  'payments',
  'collection_accounts',
  'leases',
  'bookings',
  'certificates',
  'notifications',
  'yards',
  'vendors',
  'staff_user',
  'ops_meta',
  'app_runtime',
]);

/**
 * Fails fast if Mongoose is on any database other than `storage_pms`.
 * Other apps on the cluster (phoenix_wms, FMS, etc.) use different database names.
 */
export function assertPmsDatabaseOnly(connection: Connection): void {
  const name = connection.db?.databaseName;
  if (!name) {
    throw new Error(
      'MongoDB connection has no active database. Refusing to start.',
    );
  }
  if (name !== PMS_DB_NAME) {
    throw new Error(
      `Refusing to run: YardPilot PMS may only use the "${PMS_DB_NAME}" database. ` +
        `Connected to "${name}" instead — no reads/writes will run to protect other projects.`,
    );
  }
}

/**
 * Normalizes any MongoDB connection string so the active database is `storage_pms`.
 * Other apps on the cluster (e.g. phoenix_wms, FMS) keep their own database names.
 */
export function storagePmsMongoUri(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;

  const q = trimmed.indexOf('?');
  const withoutQuery = q >= 0 ? trimmed.slice(0, q) : trimmed;
  const query = q >= 0 ? trimmed.slice(q) : '';

  const slash = withoutQuery.lastIndexOf('/');
  if (slash <= 'mongodb://'.length && slash <= 'mongodb+srv://'.length) {
    return `${withoutQuery}/${PMS_DB_NAME}${query}`;
  }

  const tail = withoutQuery.slice(slash + 1);
  if (!tail || tail.includes('@') || tail.includes(':')) {
    const base = withoutQuery.replace(/\/+$/, '');
    return `${base}/${PMS_DB_NAME}${query}`;
  }

  if (tail === PMS_DB_NAME) return trimmed;
  return `${withoutQuery.slice(0, slash)}/${PMS_DB_NAME}${query}`;
}

export function mongoEnabled(): boolean {
  return Boolean(storagePmsMongoUri(process.env.DB_URI));
}

export function requireMongoInProduction() {
  if (process.env.NODE_ENV !== 'production') return;
  if (!mongoEnabled()) {
    console.warn(
      '[pms] DB_URI is not set on this host — using file/json persistence. Add DB_URI to apps/api/.env for storage_pms.',
    );
    return;
  }
  if (!process.env.JWT_SECRET?.trim()) {
    throw new Error(
      'JWT_SECRET must be set in production when DB_URI is enabled.',
    );
  }
}