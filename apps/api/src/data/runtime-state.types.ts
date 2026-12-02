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
} from './seed.js';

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

export type RuntimeState = {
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