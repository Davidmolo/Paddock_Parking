import type { DataStoreService, QuickBooksStoredConnection } from '../data/data-store.service.js';
import type { Invoice } from '../data/seed.js';
import {
  quickBooksEnvironment,
  quickBooksGet,
  refreshQuickBooksAccessToken,
} from './quickbooks-intuit.js';

type QbInvoice = {
  Id?: string;
  DocNumber?: string;
  TxnDate?: string;
  DueDate?: string;
  TotalAmt?: number;
  Balance?: number;
  CustomerRef?: { value?: string; name?: string };
  BillEmail?: { Address?: string };
  MetaData?: { LastUpdatedTime?: string };
};

export type QuickBooksSyncResult = {
  realmId: string;
  propertyId?: string;
  fetched: number;
  created: number;
  updated: number;
  skipped: number;
  summary: string;
};

function mapInvoiceStatus(
  balance: number,
  amount: number,
  dueDate: string,
): Invoice['status'] {
  if (balance <= 0.009) return 'paid';
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) return 'overdue';
  if (balance + 0.009 < amount) return 'partial';
  return 'open';
}

export async function accessTokenForConnection(
  store: DataStoreService,
  conn: QuickBooksStoredConnection,
) {
  const skewMs = 60_000;
  const exp = Date.parse(conn.accessTokenExpiresAt ?? '');
  if (
    conn.accessToken &&
    !Number.isNaN(exp) &&
    exp > Date.now() + skewMs
  ) {
    return conn.accessToken;
  }
  const fresh = await refreshQuickBooksAccessToken(conn.refreshToken);
  store.updateQuickBooksConnection(conn.realmId, {
    accessToken: fresh.accessToken,
    refreshToken: fresh.refreshToken,
    accessTokenExpiresAt: fresh.accessTokenExpiresAt,
  });
  return fresh.accessToken;
}

async function fetchRecentQbInvoices(
  conn: QuickBooksStoredConnection,
  accessToken: string,
) {
  const query = encodeURIComponent(
    'select * from Invoice order by MetaData.LastUpdatedTime DESC MAXRESULTS 100',
  );
  const raw = await quickBooksGet<{
    QueryResponse?: { Invoice?: QbInvoice[] };
  }>({
    realmId: conn.realmId,
    accessToken,
    pathAndQuery: `query?query=${query}&minorversion=65`,
    environment: conn.environment || quickBooksEnvironment(),
  });
  return raw.QueryResponse?.Invoice ?? [];
}

export async function syncInvoicesForConnection(
  store: DataStoreService,
  conn: QuickBooksStoredConnection,
): Promise<QuickBooksSyncResult> {
  const propertyId = conn.propertyId?.trim();
  if (!propertyId) {
    throw new Error(
      `QuickBooks company ${conn.realmId} is not assigned to a yard — reconnect from Settings.`,
    );
  }

  const accessToken = await accessTokenForConnection(store, conn);
  const list = await fetchRecentQbInvoices(conn, accessToken);

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const inv of list) {
    const qbId = String(inv.Id ?? '').trim();
    if (!qbId) {
      skipped += 1;
      continue;
    }

    const qbCustomerId = String(inv.CustomerRef?.value ?? '');
    const displayName = String(inv.CustomerRef?.name ?? 'QuickBooks customer');
    const email = String(inv.BillEmail?.Address ?? '');
    const customer = store.resolveCustomerForQuickBooks({
      propertyId,
      qbCustomerId,
      displayName,
      email,
    });

    const amount =
      inv.TotalAmt != null && !Number.isNaN(Number(inv.TotalAmt))
        ? Number(inv.TotalAmt)
        : 0;
    const balance =
      inv.Balance != null && !Number.isNaN(Number(inv.Balance))
        ? Number(inv.Balance)
        : amount;
    const issuedAt = inv.TxnDate ?? new Date().toISOString().slice(0, 10);
    const dueDate = inv.DueDate ?? issuedAt;
    const number = String(inv.DocNumber || `QB-${qbId}`).trim();
    const status = mapInvoiceStatus(balance, amount, dueDate);
    const qbLastUpdatedAt = inv.MetaData?.LastUpdatedTime?.trim();

    const existing = store.invoices.find((i) => i.quickbooksId === qbId);
    const pmsOwned = existing && !existing.id.startsWith('qb-inv-');

    if (existing && pmsOwned) {
      const touchActivity =
        qbLastUpdatedAt && qbLastUpdatedAt !== existing.qbLastUpdatedAt;
      store.patchInvoice(existing.id, {
        balance: balance <= 0.009 ? 0 : balance,
        status,
        amount,
        qbLastUpdatedAt: qbLastUpdatedAt || existing.qbLastUpdatedAt,
        ...(touchActivity
          ? { pmsUpdatedAt: new Date().toISOString() }
          : {}),
      });
      updated += 1;
      continue;
    }

    const touchActivity =
      !existing ||
      (qbLastUpdatedAt && qbLastUpdatedAt !== existing.qbLastUpdatedAt);

    const row: Invoice = {
      id: existing?.id ?? `qb-inv-${qbId}`,
      quickbooksId: qbId,
      number,
      customerId: customer.id,
      propertyId,
      amount,
      balance,
      status,
      dueDate,
      issuedAt,
      qbLastUpdatedAt,
      ...(touchActivity
        ? { pmsUpdatedAt: new Date().toISOString() }
        : existing?.pmsUpdatedAt
          ? { pmsUpdatedAt: existing.pmsUpdatedAt }
          : {}),
    };

    const result = store.upsertQuickBooksInvoice(row);
    if (result.action === 'created') created += 1;
    else updated += 1;
  }

  const summary = `Synced ${list.length} QBO invoices · ${created} new · ${updated} updated · ${skipped} skipped`;
  store.updateQuickBooksConnection(conn.realmId, {
    lastSyncAt: new Date().toISOString(),
    lastSyncSummary: summary,
  });

  return {
    realmId: conn.realmId,
    propertyId,
    fetched: list.length,
    created,
    updated,
    skipped,
    summary,
  };
}

const DEFAULT_QB_SYNC_CRON = '0 */6 * * *';

export function quickBooksSyncCronExpression() {
  return (process.env.QUICKBOOKS_SYNC_CRON || DEFAULT_QB_SYNC_CRON).trim();
}

/** Interval ms for setInterval (minute or hour step in QUICKBOOKS_SYNC_CRON). */
export function parseQuickBooksSyncCron() {
  const parts = quickBooksSyncCronExpression().split(/\s+/);
  if (parts.length !== 5) return null;
  if (parts[0].startsWith('*/')) {
    const n = Number(parts[0].slice(2));
    return Number.isFinite(n) && n > 0 ? n * 60_000 : null;
  }
  if (parts[1].startsWith('*/')) {
    const n = Number(parts[1].slice(2));
    return Number.isFinite(n) && n > 0 ? n * 60 * 60_000 : null;
  }
  return null;
}

export function formatQuickBooksSyncInterval(intervalMs: number) {
  if (intervalMs % (60 * 60_000) === 0) {
    const h = intervalMs / (60 * 60_000);
    return h === 1 ? '1 hour' : `${h} hours`;
  }
  return `${intervalMs / 60_000} min`;
}