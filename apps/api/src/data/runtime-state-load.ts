import { readFileSync } from 'fs';
import { join } from 'path';
import type { StoredYard } from '../yards/yard-store.js';
import type { RuntimePersistence } from '../database/persistence/persistence.types.js';
import {
  bookings as seedBookings,
  certificates as seedCertificates,
  collections as seedCollections,
  customers as seedCustomers,
  DEMO_USER,
  emailLogs as seedEmailLogs,
  invoices as seedInvoices,
  leases as seedLeases,
  moveOuts as seedMoveOuts,
  supportLogs as seedSupportLogs,
  cancellations as seedCancellations,
  paymentApplications as seedPaymentApplications,
  qbSyncLogs as seedQbSyncLogs,
  lots as seedLots,
  notifications as seedNotifications,
  payments as seedPayments,
} from './seed.js';
import type {
  Booking,
  CertificateOfInsurance,
  Customer,
  DemoUser,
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
} from './seed.js';
import type { RuntimeState, Vendor } from './runtime-state.types.js';

export const DEFAULT_VENDOR: Vendor = {
  id: 'vendor-pedro',
  companyName: 'Valley Gate Service',
  name: 'Pedro',
  trade: 'Gates',
  phone: '',
  propertyId: 'prop-325',
  job: 'Fixed the gates at Paddock Parking 325',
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

function asRows<T extends { id: string }>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is T =>
      Boolean(row) && typeof row === 'object' && typeof (row as T).id === 'string',
  );
}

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

export function carlCustomersInExport(savedCustomers: unknown) {
  return asRows<Customer>(savedCustomers).some((row) =>
    String(row.id).startsWith('carl-c-'),
  );
}

export function runtimeStateFilePath() {
  return (
    process.env.PADDOCK_STATE_FILE ??
    join(process.cwd(), 'data', 'runtime-state.json')
  );
}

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

export function freshRuntimeState(legacyBookings: Booking[] = []): RuntimeState {
  return {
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
    bookings: mergeCarlBookings(seedBookings, legacyBookings, []),
    certificates: mergeCarlCertificates(seedCertificates, [], []),
    notifications: mergeCarlNotifications(seedNotifications, [], []),
    yards: [],
    vendors: [DEFAULT_VENDOR],
    opsMeta: {},
  };
}

export function mergePersistedRuntime(saved: Partial<RuntimeState>): RuntimeState {
  return {
    version: 1,
    user: mergeUser(saved.user),
    customers: mergeCarlCustomers(seedCustomers, saved.customers),
    lots: mergeCarlLots(seedLots, saved.lots),
    invoices: mergeCarlBilling(seedInvoices, saved.invoices),
    invoiceLines: saved.invoiceLines ? asRows<InvoiceLine>(saved.invoiceLines) : [],
    paymentApplications: asRows<PaymentApplication>(
      saved.paymentApplications ?? seedPaymentApplications,
    ),
    moveOuts: asRows<CarlMoveOut>(saved.moveOuts ?? seedMoveOuts),
    emailLogs: asRows<CarlEmailLog>(saved.emailLogs ?? seedEmailLogs),
    qbSyncLogs: asRows<CarlQbSyncLog>(saved.qbSyncLogs ?? seedQbSyncLogs),
    supportLogs: asRows<CarlSupportLog>(saved.supportLogs ?? seedSupportLogs),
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
      : [DEFAULT_VENDOR],
    opsMeta: saved.opsMeta ?? {},
  };
}

export function readStateFromFile(): { state: RuntimeState; write: boolean } {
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
    return { write: true, state: freshRuntimeState(legacy) };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as { version?: unknown }).version !== 1
  ) {
    throw new Error(
      `Runtime data file is not a valid state file (${file}). Refusing to start so live data is not replaced.`,
    );
  }
  return {
    write: false,
    state: mergePersistedRuntime(parsed as Partial<RuntimeState>),
  };
}

export async function loadRuntimeState(
  repo?: RuntimePersistence,
): Promise<{ state: RuntimeState; write: boolean }> {
  if (!repo?.enabled) {
    return readStateFromFile();
  }

  const fromDb = await repo.load();
  if (!fromDb) {
    const legacy = readLegacyBookings();
    return { write: true, state: freshRuntimeState(legacy) };
  }

  if (fromDb.version !== 1) {
    throw new Error(
      'MongoDB runtime document has an unsupported version. Refusing to start.',
    );
  }

  return {
    write: false,
    state: mergePersistedRuntime(fromDb as Partial<RuntimeState>),
  };
}