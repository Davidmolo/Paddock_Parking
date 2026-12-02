import {
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'fs';
import { dirname, join } from 'path';
import { Injectable } from '@nestjs/common';
import {
  bookings as seedBookings,
  certificates as seedCertificates,
  collections as seedCollections,
  customers as seedCustomers,
  DEMO_USER,
  emailLogs as seedEmailLogs,
  invoices as seedInvoices,
  invoiceLines as seedInvoiceLines,
  leases as seedLeases,
  moveOuts as seedMoveOuts,
  supportLogs as seedSupportLogs,
  cancellations as seedCancellations,
  paymentApplications as seedPaymentApplications,
  qbSyncLogs as seedQbSyncLogs,
  lots as seedLots,
  notifications as seedNotifications,
  payments as seedPayments,
  properties as seedProperties,
  propertyMetrics,
} from './seed.js';
import { yardFullName, yardShortName } from './property-display.js';
import { ensurePaddockLayouts } from '../yards/paddock-layout.js';
import type { StoredYard } from '../yards/yard-store.js';
import type {
  Booking,
  CertificateOfInsurance,
  CollectionAccount,
  Customer,
  DemoUser,
  Invoice,
  CarlCancellation,
  CarlEmailLog,
  CarlMoveOut,
  CarlQbSyncLog,
  CarlSupportLog,
  InvoiceLine,
  Lease,
  PaymentApplication,
  Lot,
  OpsNotification,
  Payment,
  Property,
} from './seed.js';

type RuntimeState = {
  version: 1;
  user: DemoUser;
  customers: Customer[];
  lots: Lot[];
  invoices: Invoice[];
  invoiceLines: InvoiceLine[];
  paymentApplications: PaymentApplication[];
  moveOuts: CarlMoveOut[];
  emailLogs: CarlEmailLog[];
  qbSyncLogs: CarlQbSyncLog[];
  supportLogs: CarlSupportLog[];
  cancellations: CarlCancellation[];
  payments: Payment[];
  collections: CollectionAccount[];
  leases: Lease[];
  bookings: Booking[];
  certificates: CertificateOfInsurance[];
  notifications: OpsNotification[];
  yards: StoredYard[];
  vendors: Vendor[];
  opsMeta?: {
    lastPendingDigestDate?: string;
    quickBooksDevConnected?: boolean;
    quickBooksOAuthState?: string;
    quickBooksOAuthStateAt?: string;
    quickBooksOAuthPropertyId?: string;
    quickBooksConnections?: QuickBooksStoredConnection[];
  };
};

export type QuickBooksStoredConnection = {
  realmId: string;
  propertyId?: string;
  refreshToken: string;
  accessToken?: string;
  accessTokenExpiresAt?: string;
  environment: 'sandbox' | 'production';
  connectedAt: string;
  lastSyncAt?: string;
  lastSyncSummary?: string;
};

export type Vendor = {
  id: string;
  companyName: string;
  name: string;
  trade: string;
  phone: string;
  propertyId: string;
  job: string;
};

const PEDRO: Vendor = {
  id: "vendor-pedro",
  companyName: "Valley Gate Service",
  name: "Pedro",
  trade: "Gates",
  phone: "",
  propertyId: "prop-325",
  job: "Fixed the gates at Paddock Parking 325",
};

function runtimeFile() {
  return (
    process.env.PADDOCK_STATE_FILE ??
    join(process.cwd(), 'data', 'runtime-state.json')
  );
}

function legacyBookingsFile() {
  return (
    process.env.PADDOCK_BOOKINGS_FILE ??
    join(process.cwd(), 'data', 'runtime-bookings.json')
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

function asRows<T extends { id: string }>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is T =>
      Boolean(row) && typeof row === 'object' && typeof (row as T).id === 'string',
  );
}

/** Seed rows stay available for new code, live edits and new records win. */
function mergeById<T extends { id: string }>(
  seedRows: readonly T[],
  savedRows: unknown,
): T[] {
  const saved = asRows<T>(savedRows);
  const seedIds = new Set(seedRows.map((row) => row.id));
  const savedById = new Map(saved.map((row) => [row.id, row]));
  const created = saved.filter((row) => !seedIds.has(row.id));
  const base = seedRows.map(
    (row) => savedById.get(row.id) ?? structuredClone(row),
  );
  return [...created, ...base];
}

function hasCarlRows<T extends { id: string }>(rows: T[]) {
  return rows.some((row) => String(row.id).startsWith('carl-'));
}

/** When Carl billing is loaded, drop practice seed rows and keep portal demo + Carl. */
function mergeCarlBilling<T extends { id: string; customerId?: string }>(
  seedRows: readonly T[],
  savedRows: unknown,
): T[] {
  const saved = asRows<T>(savedRows);
  if (!hasCarlRows(saved)) return mergeById(seedRows, savedRows);
  const demoId = 'c-portal-demo';
  const demo = seedRows.filter((row) => row.customerId === demoId);
  const fromSaved = saved.filter((row) => {
    if (String(row.id).startsWith('carl-') || row.customerId === demoId) {
      return true;
    }
    if (String(row.id).startsWith('qb-inv-')) return true;
    const qbId = (row as { quickbooksId?: string }).quickbooksId;
    return Boolean(qbId?.trim());
  });
  const demoIds = new Set(demo.map((row) => row.id));
  const mergedDemo = demo.map(
    (row) => fromSaved.find((item) => item.id === row.id) ?? structuredClone(row),
  );
  const carlOnly = fromSaved.filter((row) => !demoIds.has(row.id));
  return [...mergedDemo, ...carlOnly];
}

const PRACTICE_BOOKING_IDS = new Set(['bk1', 'bk2', 'bk3', 'bk-demo']);

function carlCustomersInExport(savedCustomers: unknown) {
  return asRows<Customer>(savedCustomers).some((row) =>
    String(row.id).startsWith('carl-c-'),
  );
}

/** After Carl import, onboarding demo bookings are dropped. */
function mergeCarlBookings(
  seed: readonly Booking[],
  savedRows: unknown,
  savedCustomers: unknown,
): Booking[] {
  const saved = asRows<Booking>(savedRows);
  if (!carlCustomersInExport(savedCustomers)) {
    return mergeById(seed, savedRows);
  }
  return saved.filter((row) => !PRACTICE_BOOKING_IDS.has(row.id));
}

function mergeCarlCertificates(
  seed: readonly CertificateOfInsurance[],
  savedRows: unknown,
  savedCustomers: unknown,
): CertificateOfInsurance[] {
  const saved = asRows<CertificateOfInsurance>(savedRows);
  if (!carlCustomersInExport(savedCustomers)) {
    return mergeById(seed, savedRows);
  }
  return saved.filter((row) => String(row.id).startsWith('carl-coi-'));
}

function mergeCarlNotifications(
  seed: readonly OpsNotification[],
  savedRows: unknown,
  savedCustomers: unknown,
): OpsNotification[] {
  if (!carlCustomersInExport(savedCustomers)) {
    return mergeById(seed, savedRows);
  }
  return asRows<OpsNotification>(savedRows);
}

function mergeCarlLeases(seed: readonly Lease[], savedRows: unknown): Lease[] {
  const saved = asRows<Lease>(savedRows);
  if (!saved.some((row) => String(row.id).startsWith('carl-'))) {
    return mergeById(seed, savedRows);
  }
  const landlords = seed.filter((row) => row.direction === 'landlord');
  const live = saved.filter(
    (row) =>
      String(row.id).startsWith('carl-') || row.customerId === 'c-portal-demo',
  );
  return [...landlords, ...live];
}

const PORTAL_DEMO_LOTS = new Set(['elw-demo-1', 'elw-demo-2']);

/** After Carl import, real tenants replace practice customers (Golden Horn, etc.). */
function mergeCarlCustomers(
  seed: readonly Customer[],
  savedRows: unknown,
): Customer[] {
  const saved = asRows<Customer>(savedRows);
  if (!saved.some((row) => String(row.id).startsWith('carl-c-'))) {
    return mergeById(seed, savedRows);
  }
  const portal =
    saved.find((row) => row.id === 'c-portal-demo') ??
    seed.find((row) => row.id === 'c-portal-demo');
  const carl = saved.filter(
    (row) =>
      String(row.id).startsWith('carl-c-') ||
      String(row.id).startsWith('qb-cust-') ||
      Boolean(row.quickbooksCustomerId?.trim()),
  );
  return portal ? [portal, ...carl] : carl;
}

/** After Carl import, lots come from export — keep portal demo stalls only from seed. */
function mergeCarlLots(seed: readonly Lot[], savedRows: unknown): Lot[] {
  const saved = asRows<Lot>(savedRows);
  if (
    !saved.some(
      (row) =>
        String(row.id).startsWith('carl-l-') ||
        String(row.customerId ?? '').startsWith('carl-c-'),
    )
  ) {
    return mergeById(seed, savedRows);
  }
  const portal = seed
    .filter((row) => PORTAL_DEMO_LOTS.has(row.id))
    .map((row) => saved.find((item) => item.id === row.id) ?? structuredClone(row));
  const live = saved.filter((row) => !PORTAL_DEMO_LOTS.has(row.id));
  return [...live, ...portal];
}

function mergeUser(saved: unknown): DemoUser {
  const base = structuredClone(DEMO_USER);
  if (!saved || typeof saved !== 'object') return base;
  const merged = { ...base, ...(saved as Partial<DemoUser>) };
  merged.id = base.id;
  merged.username = base.username;
  if (typeof merged.password !== 'string' || merged.password.length === 0) {
    merged.password = base.password;
  }
  return merged;
}

function readLegacyBookings(): Booking[] {
  try {
    return asRows<Booking>(JSON.parse(readFileSync(legacyBookingsFile(), 'utf8')));
  } catch {
    return [];
  }
}

function readState(): { state: RuntimeState; write: boolean } {
  const file = runtimeFile();
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      throw new Error(
        `Runtime data file is unreadable (${file}). Refusing to start so live data is not replaced.`,
      );
    }
    const legacy = readLegacyBookings();
    return {
      write: true,
      state: {
        version: 1,
        user: structuredClone(DEMO_USER),
        customers: mergeCarlCustomers(seedCustomers, []),
        lots: mergeCarlLots(seedLots, []),
        invoices: mergeCarlBilling(seedInvoices, []),
        invoiceLines: [],
        paymentApplications: [],
        moveOuts: [],
        emailLogs: [],
        qbSyncLogs: [],
        supportLogs: [],
        cancellations: [],
        payments: mergeCarlBilling(seedPayments, []),
        collections: mergeCarlBilling(seedCollections, []),
        leases: mergeCarlLeases(seedLeases, []),
        bookings: mergeCarlBookings(seedBookings, legacy, []),
        certificates: mergeCarlCertificates(seedCertificates, [], []),
        notifications: mergeCarlNotifications(seedNotifications, [], []),
        yards: [],
        vendors: [PEDRO],
      },
    };
  }

  if (!parsed || typeof parsed !== 'object' || (parsed as { version?: unknown }).version !== 1) {
    throw new Error(
      `Runtime data file is not a valid state file (${file}). Refusing to start so live data is not replaced.`,
    );
  }
  const saved = parsed as Partial<RuntimeState>;
  return {
    write: false,
    state: {
      version: 1,
      user: mergeUser(saved.user),
      customers: mergeCarlCustomers(seedCustomers, saved.customers),
      lots: mergeCarlLots(seedLots, saved.lots),
      invoices: mergeCarlBilling(seedInvoices, saved.invoices),
      invoiceLines: saved.invoiceLines
        ? asRows<InvoiceLine>(saved.invoiceLines)
        : [],
      paymentApplications: asRows<PaymentApplication>(
        saved.paymentApplications ?? seedPaymentApplications,
      ),
      moveOuts: asRows<CarlMoveOut>(saved.moveOuts ?? seedMoveOuts),
      emailLogs: asRows<CarlEmailLog>(saved.emailLogs ?? seedEmailLogs),
      qbSyncLogs: asRows<CarlQbSyncLog>(saved.qbSyncLogs ?? seedQbSyncLogs),
      supportLogs: asRows<CarlSupportLog>(
        saved.supportLogs ?? seedSupportLogs,
      ),
      cancellations: asRows<CarlCancellation>(
        saved.cancellations ?? seedCancellations,
      ),
      payments: mergeCarlBilling(seedPayments, saved.payments),
      collections: mergeCarlBilling(seedCollections, saved.collections),
      leases: mergeCarlLeases(seedLeases, saved.leases),
      bookings: mergeCarlBookings(
        seedBookings,
        saved.bookings,
        saved.customers,
      ),
      certificates: mergeCarlCertificates(
        seedCertificates,
        saved.certificates,
        saved.customers,
      ),
      notifications: mergeCarlNotifications(
        seedNotifications,
        saved.notifications,
        saved.customers,
      ),
      yards: asRows<StoredYard>(saved.yards),
      vendors: Array.isArray(saved.vendors)
        ? asRows<Vendor>(saved.vendors).map((vendor) => ({
            ...vendor,
            companyName: vendor.companyName?.trim() || '',
          }))
        : [PEDRO],
      opsMeta: saved.opsMeta ?? {},
    },
  };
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

@Injectable()
export class DataStoreService {
  readonly propertyMetrics = propertyMetrics;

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
  private hydrating = true;
  private writing = false;

  constructor() {
    const loaded = readState();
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
    if (loaded.write || addedPaddock) this.flush();
    process.once('SIGTERM', () => this.flush());
    process.once('SIGINT', () => this.flush());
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

  upsertQuickBooksConnection(row: QuickBooksStoredConnection) {
    if (!this.state.opsMeta) this.state.opsMeta = {};
    const list = this.state.opsMeta.quickBooksConnections ?? [];
    let next = list.filter((item) => item.realmId !== row.realmId);
    if (row.propertyId) {
      next = next.map((item) =>
        item.propertyId === row.propertyId
          ? { ...item, propertyId: undefined }
          : item,
      );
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
    if (this.hydrating || this.writing) return;
    this.writing = true;
    try {
      const file = runtimeFile();
      mkdirSync(dirname(file), { recursive: true });
      atomicWrite(file, JSON.stringify(this.state));
    } finally {
      this.writing = false;
    }
  }
}
