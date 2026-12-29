import { mkdirSync, renameSync, unlinkSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { RuntimePersistence } from '../database/persistence/persistence.types.js';
import {
  catalogEntry,
  catalogToPropertyRow,
  liveCatalogEntries,
} from './property-catalog.js';
import { properties as seedProperties, propertyMetrics } from './seed.js';
import { yardFullName, yardShortName } from './property-display.js';
import { archiveDuplicateElwoodYards, ensureElwood925Layout } from '../yards/elwood-layout.js';
import { ensurePaddockLayouts } from '../yards/paddock-layout.js';
import type {
  CollectionAccount,
  Customer,
  DemoUser,
  Invoice,
  CarlMoveOut,
  CarlEmailLog,
  CarlQbSyncLog,
  CarlSupportLog,
  CarlCancellation,
  InvoiceLine,
  Lease,
  PaymentApplication,
  Lot,
  OpsNotification,
  Payment,
  Property,
  Booking,
  CertificateOfInsurance,
} from './seed.js';
import { loadRuntimeState } from './runtime-state-load.js';
import type {
  QuickBooksStoredConnection,
  RuntimeState,
  Vendor,
} from './runtime-state.types.js';
import type { StoredYard } from '../yards/yard-store.js';

export type { QuickBooksStoredConnection, Vendor } from './runtime-state.types.js';

function runtimeFile() {
  return (
    process.env.PADDOCK_STATE_FILE ??
    join(process.cwd(), 'data', 'runtime-state.json')
  );
}

function track<T>(value: T, save: () => void, seen: WeakMap<object, unknown>): T {
  if (!value || typeof value !== 'object') return value;
  const cached = seen.get(value);
  if (cached) return cached as T;
  const proxy = new Proxy(value, {
    get(target, prop, receiver) {
      if (prop === 'toJSON') return () => target;
      if (prop === Symbol.iterator && Array.isArray(target)) {
        const rows = target as unknown[];
        return function* () {
          for (let i = 0; i < rows.length; i++) yield track(rows[i], save, seen);
        };
      }
      const current = Reflect.get(target, prop, receiver);
      if (typeof current === 'function') return current;
      return track(current, save, seen);
    },
    set(target, prop, next) {
      const prev = Reflect.get(target, prop);
      const ok = Reflect.set(target, prop, next);
      if (ok && !Object.is(prev, next)) save();
      return ok;
    },
    deleteProperty(target, prop) {
      if (!Reflect.has(target, prop)) return true;
      const ok = Reflect.deleteProperty(target, prop);
      if (ok) save();
      return ok;
    },
  });
  seen.set(value, proxy);
  return proxy as T;
}

function atomicWrite(file: string, json: string) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, json);
  try {
    renameSync(tmp, file);
  } catch {
    unlinkSync(file);
    renameSync(tmp, file);
  }
}

const MONGO_FLUSH_MS = 200;

@Injectable()
export class DataStoreService implements OnModuleDestroy {
  readonly propertyMetrics = propertyMetrics;

  /** Live catalog lands first, then any custom yards — used for QuickBooks rows. */
  catalogAndCustomProperties(): Property[] {
    const byId = new Map<string, Property>();
    for (const entry of liveCatalogEntries()) {
      byId.set(entry.id, catalogToPropertyRow(entry));
    }
    for (const row of this.properties) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
    return [...byId.values()].sort((a, b) => {
      const ao = catalogEntry(a.id)?.sortOrder ?? 999;
      const bo = catalogEntry(b.id)?.sortOrder ?? 999;
      return ao - bo;
    });
  }

  get properties(): Property[] {
    return [
      ...seedProperties,
      ...this.yards
        .filter((yard) => !yard.archived && !seedProperties.some((property) => property.id === yard.id))
        .map((yard) => {
          const line = [yard.address, yard.city].filter(Boolean).join(', ');
          const short = yardShortName(yard.id, yard.name, line || yard.address);
          return {
            id: yard.id,
            name: short,
            fullName: yardFullName(yard.id, short, line || yard.address, yard.fullName),
            address: yard.address?.trim() || '',
            city: yard.city?.trim() || 'Phoenix, AZ',
            legalEntityName: yard.lease?.lessee || short,
          };
        }),
    ];
  }

  user!: DemoUser;
  customers!: Customer[];
  lots!: Lot[];
  invoices!: Invoice[];
  invoiceLines!: InvoiceLine[];
  paymentApplications!: PaymentApplication[];
  moveOuts!: CarlMoveOut[];
  emailLogs!: CarlEmailLog[];
  qbSyncLogs!: CarlQbSyncLog[];
  supportLogs!: CarlSupportLog[];
  cancellations!: CarlCancellation[];
  payments!: Payment[];
  collections!: CollectionAccount[];
  leases!: Lease[];
  bookings!: Booking[];
  certificates!: CertificateOfInsurance[];
  notifications!: OpsNotification[];
  yards!: StoredYard[];
  vendors!: Vendor[];

  private readonly state: RuntimeState;
  private readonly persistence?: RuntimePersistence;
  private hydrating = true;
  private writing = false;
  private mongoFlushTimer?: ReturnType<typeof setTimeout>;
  private persistOnShutdown?: () => void;

  private constructor(
    loaded: { state: RuntimeState; write: boolean },
    persistence?: RuntimePersistence,
  ) {
    this.persistence = persistence?.enabled ? persistence : undefined;
    this.state = loaded.state;
    if (!Array.isArray(this.state.invoiceLines)) this.state.invoiceLines = [];
    if (!Array.isArray(this.state.paymentApplications)) {
      this.state.paymentApplications = [];
    }
    if (!Array.isArray(this.state.moveOuts)) this.state.moveOuts = [];
    if (!Array.isArray(this.state.emailLogs)) this.state.emailLogs = [];
    if (!Array.isArray(this.state.qbSyncLogs)) this.state.qbSyncLogs = [];
    if (!Array.isArray(this.state.supportLogs)) this.state.supportLogs = [];
    if (!Array.isArray(this.state.cancellations)) this.state.cancellations = [];
    if (!this.state.opsMeta) this.state.opsMeta = {};
    const seen = new WeakMap<object, unknown>();
    const save = () => this.flush();
    this.user = track(this.state.user, save, seen);
    this.customers = track(this.state.customers, save, seen);
    this.lots = track(this.state.lots, save, seen);
    this.invoices = track(this.state.invoices, save, seen);
    this.invoiceLines = track(this.state.invoiceLines, save, seen);
    this.paymentApplications = track(
      this.state.paymentApplications,
      save,
      seen,
    );
    this.moveOuts = track(this.state.moveOuts, save, seen);
    this.emailLogs = track(this.state.emailLogs, save, seen);
    this.qbSyncLogs = track(this.state.qbSyncLogs, save, seen);
    this.supportLogs = track(this.state.supportLogs, save, seen);
    this.cancellations = track(this.state.cancellations, save, seen);
    this.payments = track(this.state.payments, save, seen);
    this.collections = track(this.state.collections, save, seen);
    this.leases = track(this.state.leases, save, seen);
    this.bookings = track(this.state.bookings, save, seen);
    this.certificates = track(this.state.certificates, save, seen);
    this.notifications = track(this.state.notifications, save, seen);
    this.yards = track(this.state.yards, save, seen);
    this.vendors = track(this.state.vendors, save, seen);
    this.hydrating = false;
    const addedPaddock = ensurePaddockLayouts(this.state);
    const addedElwood = ensureElwood925Layout(this.state);
    const archivedDup925 = archiveDuplicateElwoodYards(this.state);
    if (loaded.write || addedPaddock || addedElwood || archivedDup925 > 0) this.flushSync();
    this.persistOnShutdown = () => {
      void this.flushSync();
    };
    process.once('SIGTERM', this.persistOnShutdown);
    process.once('SIGINT', this.persistOnShutdown);
  }

  static async bootstrap(
    persistence?: RuntimePersistence,
  ): Promise<DataStoreService> {
    const loaded = await loadRuntimeState(persistence);
    return new DataStoreService(loaded, persistence);
  }

  onModuleDestroy() {
    if (this.persistOnShutdown) {
      process.off('SIGTERM', this.persistOnShutdown);
      process.off('SIGINT', this.persistOnShutdown);
    }
    clearTimeout(this.mongoFlushTimer);
    void this.flushSync();
  }

  mongoConnected() {
    return Boolean(this.persistence?.enabled);
  }

  pendingDigestSentToday() {
    const today = new Date().toISOString().slice(0, 10);
    return this.state.opsMeta?.lastPendingDigestDate === today;
  }

  markPendingDigestSent() {
    if (!this.state.opsMeta) this.state.opsMeta = {};
    this.state.opsMeta.lastPendingDigestDate = new Date().toISOString().slice(0, 10);
    this.flush();
  }

  setQuickBooksDevConnected(on: boolean) {
    if (!this.state.opsMeta) this.state.opsMeta = {};
    this.state.opsMeta.quickBooksDevConnected = on;
    this.flush();
  }

  quickBooksDevConnected() {
    return Boolean(this.state.opsMeta?.quickBooksDevConnected);
  }

  setQuickBooksOAuthState(state: string, propertyId?: string) {
    if (!this.state.opsMeta) this.state.opsMeta = {};
    this.state.opsMeta.quickBooksOAuthState = state;
    this.state.opsMeta.quickBooksOAuthStateAt = new Date().toISOString();
    if (propertyId?.trim()) {
      this.state.opsMeta.quickBooksOAuthPropertyId = propertyId.trim();
    } else {
      delete this.state.opsMeta.quickBooksOAuthPropertyId;
    }
    this.flush();
  }

  consumeQuickBooksOAuthPropertyId(): string | undefined {
    const id = this.state.opsMeta?.quickBooksOAuthPropertyId?.trim();
    if (id) delete this.state.opsMeta!.quickBooksOAuthPropertyId;
    return id || undefined;
  }

  validateQuickBooksOAuthState(state: string) {
    const saved = this.state.opsMeta?.quickBooksOAuthState;
    if (!saved || saved !== state) return false;
    const at = Date.parse(this.state.opsMeta?.quickBooksOAuthStateAt ?? '');
    if (Number.isNaN(at) || Date.now() - at > 15 * 60 * 1000) return false;
    delete this.state.opsMeta!.quickBooksOAuthState;
    delete this.state.opsMeta!.quickBooksOAuthStateAt;
    this.flush();
    return true;
  }

  quickBooksConnections(): QuickBooksStoredConnection[] {
    return [...(this.state.opsMeta?.quickBooksConnections ?? [])];
  }

  dedupeQuickBooksConnections(): boolean {
    const list = this.state.opsMeta?.quickBooksConnections;
    if (!list?.length) return false;

    const byRealm = new Map<string, QuickBooksStoredConnection>();
    for (const row of list) {
      const prev = byRealm.get(row.realmId);
      if (!prev) {
        byRealm.set(row.realmId, row);
        continue;
      }
      const prefer =
        (row.propertyId && !prev.propertyId) ||
        (row.propertyId === prev.propertyId &&
          (row.connectedAt ?? '') > (prev.connectedAt ?? ''));
      if (prefer) byRealm.set(row.realmId, row);
    }

    const byProperty = new Map<string, QuickBooksStoredConnection>();
    const unassigned: QuickBooksStoredConnection[] = [];
    for (const row of byRealm.values()) {
      const pid = row.propertyId?.trim();
      if (!pid) {
        unassigned.push(row);
        continue;
      }
      const prev = byProperty.get(pid);
      if (!prev || (row.connectedAt ?? '') > (prev.connectedAt ?? '')) {
        byProperty.set(pid, row);
      }
    }

    const next = [...byProperty.values(), ...unassigned];
    const same =
      next.length === list.length &&
      next.every((row, i) => row.realmId === list[i]?.realmId);
    if (same) return false;

    if (!this.state.opsMeta) this.state.opsMeta = {};
    this.state.opsMeta.quickBooksConnections = next;
    this.flush();
    return true;
  }

  upsertQuickBooksConnection(row: QuickBooksStoredConnection) {
    if (!this.state.opsMeta) this.state.opsMeta = {};
    let next = this.state.opsMeta.quickBooksConnections ?? [];
    next = next.filter((item) => item.realmId !== row.realmId);
    const pid = row.propertyId?.trim();
    if (pid) {
      next = next.filter((item) => item.propertyId !== pid);
    }
    next.push(row);
    this.state.opsMeta.quickBooksConnections = next;
    this.state.opsMeta.quickBooksDevConnected = false;
    this.flush();
  }

  updateQuickBooksConnection(
    realmId: string,
    patch: Partial<QuickBooksStoredConnection>,
  ) {
    if (!this.state.opsMeta?.quickBooksConnections) return false;
    const idx = this.state.opsMeta.quickBooksConnections.findIndex(
      (c) => c.realmId === realmId,
    );
    if (idx < 0) return false;
    this.state.opsMeta.quickBooksConnections[idx] = {
      ...this.state.opsMeta.quickBooksConnections[idx],
      ...patch,
    };
    this.flush();
    return true;
  }

  removeQuickBooksConnection(realmId: string) {
    if (!this.state.opsMeta?.quickBooksConnections) return false;
    const before = this.state.opsMeta.quickBooksConnections.length;
    this.state.opsMeta.quickBooksConnections =
      this.state.opsMeta.quickBooksConnections.filter(
        (c) => c.realmId !== realmId,
      );
    if (this.state.opsMeta.quickBooksConnections.length === before) {
      return false;
    }
    this.flush();
    return true;
  }

  quickBooksConnectionForProperty(propertyId: string) {
    return this.state.opsMeta?.quickBooksConnections?.find(
      (c) => c.propertyId === propertyId,
    );
  }

  resolveCustomerForQuickBooks(opts: {
    propertyId: string;
    qbCustomerId: string;
    displayName: string;
    email: string;
  }): Customer {
    const name = (opts.displayName || 'QuickBooks customer').trim();
    const email = opts.email.trim();
    const qbId = opts.qbCustomerId.trim();
    let customer = this.customers.find(
      (c) =>
        c.propertyId === opts.propertyId &&
        qbId &&
        c.quickbooksCustomerId === qbId,
    );
    if (!customer && email) {
      customer = this.customers.find(
        (c) =>
          c.propertyId === opts.propertyId &&
          c.email.toLowerCase() === email.toLowerCase(),
      );
    }
    if (!customer) {
      customer = this.customers.find(
        (c) =>
          c.propertyId === opts.propertyId &&
          c.name.localeCompare(name, undefined, { sensitivity: 'accent' }) ===
            0,
      );
    }
    if (customer) {
      if (qbId && customer.quickbooksCustomerId !== qbId) {
        customer.quickbooksCustomerId = qbId;
        this.flush();
      }
      return customer;
    }
    const created: Customer = {
      id: `qb-cust-${qbId || Date.now()}`,
      name,
      contactName: name,
      email: email || `${qbId || 'qb'}@quickbooks.local`,
      phone: '',
      propertyId: opts.propertyId,
      contractType: 'month_to_month',
      paymentStatus: 'current',
      balanceDue: 0,
      securityDeposit: 0,
      leaseStatus: 'QuickBooks import',
      insuranceOk: false,
      achEnabled: false,
      gateCode: '',
      isActive: true,
      lotIds: [],
      leaseStart: new Date().toISOString().slice(0, 10),
      documents: [],
      notes: 'Created from QuickBooks invoice sync',
      quickbooksCustomerId: qbId || undefined,
    };
    this.customers.push(created);
    this.flush();
    return created;
  }

  patchCustomer(id: string, patch: Partial<Customer>) {
    const row = this.customers.find((c) => c.id === id);
    if (!row) return null;
    Object.assign(row, patch);
    this.flush();
    return row;
  }

  invoiceById(id: string) {
    return this.invoices.find((i) => i.id === id);
  }

  invoiceLinesFor(invoiceId: string) {
    return this.invoiceLines.filter((l) => l.invoiceId === invoiceId);
  }

  replaceInvoiceLines(
    invoiceId: string,
    lines: Omit<InvoiceLine, 'id' | 'invoiceId'>[],
  ) {
    this.invoiceLines = this.invoiceLines.filter(
      (l) => l.invoiceId !== invoiceId,
    );
    for (const [index, line] of lines.entries()) {
      this.invoiceLines.push({
        id: `inv-line-${invoiceId}-${index}`,
        invoiceId,
        description: line.description,
        itemType: line.itemType || 'other',
        quantity: line.quantity,
        rate: line.rate,
        amount: line.amount,
      });
    }
    this.flush();
  }

  patchInvoice(id: string, patch: Partial<Invoice>) {
    const row = this.invoices.find((i) => i.id === id);
    if (!row) return null;
    Object.assign(row, patch);
    this.flush();
    return row;
  }

  invoicesPendingQuickBooksPush(propertyId?: string, limit = 50) {
    return this.invoices
      .filter((i) => {
        if (i.quickbooksId) return false;
        if (i.amount <= 0) return false;
        if (propertyId && i.propertyId !== propertyId) return false;
        return this.quickBooksConnectionForProperty(i.propertyId);
      })
      .slice(0, limit);
  }

  upsertQuickBooksInvoice(row: Invoice) {
    const byQb = row.quickbooksId
      ? this.invoices.find((i) => i.quickbooksId === row.quickbooksId)
      : undefined;
    if (byQb) {
      Object.assign(byQb, row, { id: byQb.id });
      this.flush();
      return { action: 'updated' as const, invoice: byQb };
    }
    const number = row.number?.trim();
    if (
      number &&
      this.invoices.some(
        (i) =>
          i.number === number &&
          i.propertyId === row.propertyId &&
          !i.quickbooksId,
      )
    ) {
      row.number = `QB-${number}-${row.quickbooksId}`;
    }
    this.invoices.push(row);
    this.flush();
    return { action: 'created' as const, invoice: row };
  }

  private flush() {
    if (this.hydrating) return;
    if (this.persistence) {
      clearTimeout(this.mongoFlushTimer);
      this.mongoFlushTimer = setTimeout(() => {
        void this.persistence!.save(this.state).catch((err) => {
          console.error('MongoDB persistence failed', err);
        });
      }, MONGO_FLUSH_MS);
      return;
    }
    void this.flushSync();
  }

  private async flushSync() {
    if (this.hydrating || this.writing) return;
    this.writing = true;
    clearTimeout(this.mongoFlushTimer);
    try {
      if (this.persistence) {
        await this.persistence.save(this.state);
        return;
      }
      const file = runtimeFile();
      mkdirSync(dirname(file), { recursive: true });
      atomicWrite(file, JSON.stringify(this.state));
    } finally {
      this.writing = false;
    }
  }
}
