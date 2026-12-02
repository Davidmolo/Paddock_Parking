import type { DataStoreService } from '../data/data-store.service.js';
import type { Customer, Invoice } from '../data/seed.js';
import {
  quickBooksEnvironment,
  quickBooksGet,
  quickBooksPost,
} from './quickbooks-intuit.js';
import { accessTokenForConnection } from './quickbooks-invoice-sync.js';

type QbInvoice = {
  Id?: string;
  SyncToken?: string;
  DocNumber?: string;
  Line?: Array<{
    Id?: string;
    DetailType?: string;
    Amount?: number;
    Description?: string;
    SalesItemLineDetail?: {
      Qty?: number;
      UnitPrice?: number;
      ItemRef?: { value?: string };
    };
  }>;
};

function pushEnabled() {
  return (
    String(process.env.QUICKBOOKS_PUSH_ENABLED ?? 'true').toLowerCase() !==
    'false'
  );
}

function escapeQbQueryLiteral(value: string) {
  return value.replace(/'/g, "\\'");
}

async function defaultServiceItemId(
  realmId: string,
  accessToken: string,
  environment: 'sandbox' | 'production',
) {
  const query = encodeURIComponent(
    "select Id from Item where Type = 'Service' maxresults 1",
  );
  const raw = await quickBooksGet<{
    QueryResponse?: { Item?: Array<{ Id?: string }> };
  }>({
    realmId,
    accessToken,
    pathAndQuery: `query?query=${query}&minorversion=65`,
    environment,
  });
  const id = raw.QueryResponse?.Item?.[0]?.Id;
  if (!id) throw new Error('No Service item found in QuickBooks');
  return String(id);
}

async function ensureQbCustomer(
  store: DataStoreService,
  customer: Customer,
  realmId: string,
  accessToken: string,
  environment: 'sandbox' | 'production',
) {
  if (customer.quickbooksCustomerId) {
    return customer.quickbooksCustomerId;
  }
  const safeName = escapeQbQueryLiteral(customer.name.trim());
  const query = encodeURIComponent(
    `select Id from Customer where DisplayName = '${safeName}' maxresults 1`,
  );
  const found = await quickBooksGet<{
    QueryResponse?: { Customer?: Array<{ Id?: string }> };
  }>({
    realmId,
    accessToken,
    pathAndQuery: `query?query=${query}&minorversion=65`,
    environment,
  });
  const existing = found.QueryResponse?.Customer?.[0]?.Id;
  if (existing) {
    store.patchCustomer(customer.id, { quickbooksCustomerId: String(existing) });
    return String(existing);
  }

  const email =
    customer.email?.includes('@') ?
      customer.email
    : `pms+${customer.id}@phoenixstorageyards.local`;

  const created = await quickBooksPost<{ Customer?: { Id?: string } }>({
    realmId,
    accessToken,
    pathAndQuery: 'customer?minorversion=65',
    environment,
    body: {
      DisplayName: customer.name.slice(0, 100),
      PrimaryEmailAddr: { Address: email.slice(0, 100) },
      Notes: `PMS customer ${customer.id}`,
    },
  });
  const id = String(created.Customer?.Id ?? '');
  if (!id) throw new Error('QuickBooks did not return a customer id');
  store.patchCustomer(customer.id, { quickbooksCustomerId: id });
  return id;
}

export type PushInvoiceResult = {
  invoiceId: string;
  pushed: boolean;
  quickbooksId?: string;
  skipped?: string;
  error?: string;
};

export async function pushInvoiceToQuickBooks(
  store: DataStoreService,
  invoiceId: string,
): Promise<PushInvoiceResult> {
  if (!pushEnabled()) {
    return { invoiceId, pushed: false, skipped: 'push_disabled' };
  }

  const invoice = store.invoiceById(invoiceId);
  if (!invoice) throw new Error('Invoice not found');

  if (invoice.quickbooksId) {
    return {
      invoiceId,
      pushed: false,
      quickbooksId: invoice.quickbooksId,
      skipped: 'already_pushed',
    };
  }

  const conn = store.quickBooksConnectionForProperty(invoice.propertyId);
  if (!conn) {
    store.patchInvoice(invoiceId, {
      quickbooksPushError: 'No QuickBooks connection for this yard',
    });
    return { invoiceId, pushed: false, skipped: 'not_connected' };
  }

  const customer = store.customers.find((c) => c.id === invoice.customerId);
  if (!customer) throw new Error('Customer not found');

  const accessToken = await accessTokenForConnection(store, conn);
  const environment = conn.environment || quickBooksEnvironment();

  try {
    const qbCustomerId = await ensureQbCustomer(
      store,
      customer,
      conn.realmId,
      accessToken,
      environment,
    );
    const itemId = await defaultServiceItemId(
      conn.realmId,
      accessToken,
      environment,
    );

    const amount = Math.round(invoice.amount * 100) / 100;
    const dueDate = invoice.dueDate;
    const txnDate = invoice.issuedAt || dueDate;
    const privateNote = `PMS:inv:${invoice.id}`.slice(0, 4000);

    const payload: Record<string, unknown> = {
      CustomerRef: { value: qbCustomerId },
      TxnDate: txnDate,
      DueDate: dueDate,
      PrivateNote: privateNote,
      Line: [
        {
          DetailType: 'SalesItemLineDetail',
          Amount: amount,
          Description: `Phoenix PMS · ${invoice.number || invoice.id}`.slice(
            0,
            4000,
          ),
          SalesItemLineDetail: {
            ItemRef: { value: itemId },
            Qty: 1,
            UnitPrice: amount,
          },
        },
      ],
    };
    if (invoice.number?.trim()) {
      payload.DocNumber = invoice.number.trim().slice(0, 21);
    }

    const created = await quickBooksPost<{ Invoice?: QbInvoice }>({
      realmId: conn.realmId,
      accessToken,
      pathAndQuery: 'invoice?minorversion=65',
      environment,
      body: payload,
      requestId: `pms-inv-${invoice.id}`.replace(/[^a-zA-Z0-9_-]/g, '-'),
    });

    const qbId = String(created.Invoice?.Id ?? '');
    const syncToken = String(created.Invoice?.SyncToken ?? '');
    if (!qbId) throw new Error('QuickBooks did not return an invoice id');

    store.patchInvoice(invoiceId, {
      quickbooksId: qbId,
      quickbooksSyncToken: syncToken || undefined,
      quickbooksPushError: '',
      number: created.Invoice?.DocNumber || invoice.number,
      pmsUpdatedAt: new Date().toISOString(),
    });

    return { invoiceId, pushed: true, quickbooksId: qbId };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    store.patchInvoice(invoiceId, {
      quickbooksPushError: message.slice(0, 500),
    });
    return { invoiceId, pushed: false, error: message };
  }
}

export async function pushPendingInvoicesToQuickBooks(
  store: DataStoreService,
  propertyId?: string,
) {
  const pending = store.invoicesPendingQuickBooksPush(propertyId);
  const results = [];
  for (const inv of pending) {
    results.push(await pushInvoiceToQuickBooks(store, inv.id));
  }
  return {
    attempted: results.length,
    pushed: results.filter((r) => r.pushed).length,
    results,
  };
}

export async function updateInvoiceInQuickBooks(
  store: DataStoreService,
  invoiceId: string,
): Promise<{ synced: boolean; skipped?: string; error?: string }> {
  if (!pushEnabled()) return { synced: false, skipped: 'push_disabled' };

  const invoice = store.invoiceById(invoiceId);
  if (!invoice?.quickbooksId) {
    return { synced: false, skipped: 'not_in_quickbooks' };
  }

  const conn = store.quickBooksConnectionForProperty(invoice.propertyId);
  if (!conn) return { synced: false, skipped: 'not_connected' };

  const accessToken = await accessTokenForConnection(store, conn);
  const environment = conn.environment || quickBooksEnvironment();
  const qbId = invoice.quickbooksId;

  try {
    const raw = await quickBooksGet<{ Invoice?: QbInvoice }>({
      realmId: conn.realmId,
      accessToken,
      pathAndQuery: `invoice/${qbId}?minorversion=65`,
      environment,
    });
    const qbInv = raw.Invoice;
    if (!qbInv?.Id || qbInv.SyncToken == null) {
      throw new Error('QuickBooks invoice missing SyncToken');
    }

    const sales = (qbInv.Line ?? []).filter(
      (l) => l.DetailType === 'SalesItemLineDetail',
    );
    const pmsLines = store.invoiceLinesFor(invoice.id);
    const itemId = await defaultServiceItemId(
      conn.realmId,
      accessToken,
      environment,
    );
    const lines: Array<Record<string, unknown>> = [];

    if (pmsLines.length > 0) {
      for (let i = 0; i < pmsLines.length; i += 1) {
        const row = pmsLines[i];
        const qty = Number(row.quantity) || 1;
        const amount = Math.round(Number(row.amount) * 100) / 100;
        const unit = Math.round((Number(row.rate) || amount / qty) * 100) / 100;
        const old = sales[i];
        const line: Record<string, unknown> = {
          DetailType: 'SalesItemLineDetail',
          Amount: amount,
          Description: row.description.slice(0, 4000),
          SalesItemLineDetail: {
            ItemRef: old?.SalesItemLineDetail?.ItemRef ?? { value: itemId },
            Qty: qty,
            UnitPrice: unit,
          },
        };
        if (old?.Id) line.Id = old.Id;
        lines.push(line);
      }
    } else if (sales.length === 1) {
      const old = sales[0];
      const target = Math.round(invoice.amount * 100) / 100;
      const qty = Number(old.SalesItemLineDetail?.Qty ?? 1) || 1;
      lines.push({
        Id: old.Id,
        DetailType: 'SalesItemLineDetail',
        Amount: target,
        Description: old.Description || invoice.number || invoice.id,
        SalesItemLineDetail: {
          ItemRef: old.SalesItemLineDetail?.ItemRef,
          Qty: qty,
          UnitPrice: Math.round((target / qty) * 100) / 100,
        },
      });
    } else if (sales.length === 0) {
      const target = Math.round(invoice.amount * 100) / 100;
      lines.push({
        DetailType: 'SalesItemLineDetail',
        Amount: target,
        Description: `Phoenix PMS · ${invoice.number || invoice.id}`,
        SalesItemLineDetail: {
          ItemRef: { value: itemId },
          Qty: 1,
          UnitPrice: target,
        },
      });
    } else {
      return { synced: false, skipped: 'complex_qb_lines' };
    }

    const privateNote = [
      `PMS:inv:${invoice.id}`,
      invoice.notes?.trim(),
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 4000);

    const updated = await quickBooksPost<{ Invoice?: QbInvoice }>({
      realmId: conn.realmId,
      accessToken,
      pathAndQuery: 'invoice?minorversion=65',
      environment,
      body: {
        sparse: true,
        Id: qbInv.Id,
        SyncToken: qbInv.SyncToken,
        DueDate: invoice.dueDate,
        TxnDate: invoice.issuedAt || invoice.dueDate,
        PrivateNote: privateNote,
        Line: lines,
      },
    });

    store.patchInvoice(invoiceId, {
      quickbooksSyncToken: updated.Invoice?.SyncToken,
      quickbooksPushError: '',
    });

    return { synced: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    store.patchInvoice(invoiceId, { quickbooksPushError: message.slice(0, 500) });
    return { synced: false, error: message };
  }
}