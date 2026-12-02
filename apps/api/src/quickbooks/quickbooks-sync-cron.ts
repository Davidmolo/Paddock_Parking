import type { DataStoreService } from '../data/data-store.service.js';
import type { QuickBooksService } from './quickbooks.service.js';
import {
  formatQuickBooksSyncInterval,
  parseQuickBooksSyncCron,
  quickBooksSyncCronExpression,
} from './quickbooks-invoice-sync.js';

let running = false;
let timer: ReturnType<typeof setInterval> | null = null;

export function startQuickBooksInvoiceSyncCron(
  quickbooks: QuickBooksService,
  store: DataStoreService,
) {
  const keys =
    Boolean(process.env.QUICKBOOKS_CLIENT_ID?.trim()) &&
    Boolean(process.env.QUICKBOOKS_CLIENT_SECRET?.trim());
  const enabled =
    String(process.env.QUICKBOOKS_SYNC_ENABLED ?? 'true').toLowerCase() !==
    'false';
  const intervalMs = parseQuickBooksSyncCron();

  if (!enabled) {
    console.log('[qb-cron] disabled (QUICKBOOKS_SYNC_ENABLED=false)');
    return;
  }
  if (!keys) {
    console.log('[qb-cron] skipped — QuickBooks keys not configured');
    return;
  }
  if (!intervalMs) {
    console.log(
      `[qb-cron] skipped — set QUICKBOOKS_SYNC_CRON (e.g. 0 */6 * * *) — got ${quickBooksSyncCronExpression()}`,
    );
    return;
  }

  const tick = async () => {
    if (running) return;
    if (!store.quickBooksConnections().length) return;
    running = true;
    try {
      const result = await quickbooks.syncInvoices();
      for (const row of result.results) {
        if (row.ok) console.log(`[qb-cron] ${row.summary}`);
        else console.error(`[qb-cron] ${row.realmId}: ${row.error}`);
      }
    } catch (err) {
      console.error(
        '[qb-cron] sync failed',
        err instanceof Error ? err.message : err,
      );
    } finally {
      running = false;
    }
  };

  timer = setInterval(() => void tick(), intervalMs);
  console.log(
    `[qb-cron] invoice sync every ${formatQuickBooksSyncInterval(intervalMs)} (${quickBooksSyncCronExpression()}) — manual Sync still available`,
  );

  setTimeout(() => void tick(), 15_000);
}

export function stopQuickBooksInvoiceSyncCron() {
  if (timer) clearInterval(timer);
  timer = null;
}