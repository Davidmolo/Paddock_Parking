import type { PortalHome } from "@/app/portal/types";
import type { AddedYard } from "@/components/lots/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("pp_token");
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, `API unreachable at ${API_URL}`);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const raw = body.message ?? "Request failed";
    const message = Array.isArray(raw) ? raw.join(". ") : String(raw);
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function downloadApiText(path: string, filename: string) {
  const token = getToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { headers, cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const raw = body.message ?? "Download failed";
    const message = Array.isArray(raw) ? raw.join(". ") : String(raw);
    throw new ApiError(res.status, message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export type AuthUser = {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: string;
};

export type Property = {
  id: string;
  name: string;
  fullName?: string;
  address: string;
  city: string;
  legalEntityName?: string;
};

export type LeaseDirection = "tenant" | "landlord";

export type CoiStatus =
  | "valid"
  | "expiring"
  | "expired"
  | "mismatch"
  | "missing";

export type LeaseStage =
  | "not_contacted"
  | "outreach_sent"
  | "negotiating"
  | "notice_given"
  | "renewed"
  | "exiting";

export type LeaseRecord = {
  id: string;
  direction: LeaseDirection;
  propertyId: string;
  propertyName?: string;
  legalEntityName?: string;
  customerId?: string;
  customerName?: string;
  landlordName?: string;
  landlordContact?: string;
  landlordEmail?: string;
  partyName: string;
  lotNumbers: string[];
  startDate: string;
  endDate?: string;
  renewalDate?: string;
  notificationLeadDays: number;
  termMonths?: number;
  monthlyRent: number;
  status: "active" | "pending" | "expired" | "terminated";
  stage?: LeaseStage;
  achEnabled: boolean;
  notes?: string;
  daysToRenewal: number | null;
  noticeDue: boolean;
  urgency: "overdue" | "due" | "upcoming" | "ok";
  notifyByDate?: string;
};

export type LeaseSummary = {
  total: number;
  tenant: number;
  landlord: number;
  renewalsDue: number;
  renewalsOverdue: number;
};

export type CertificateInfo = {
  id?: string;
  customerId?: string;
  propertyId?: string;
  carrier?: string;
  policyNumber?: string;
  effectiveDate?: string;
  expirationDate?: string;
  additionalInsuredName?: string;
  documentId?: string;
  notes?: string;
  status: CoiStatus;
  matchesEntity: boolean;
  requiredAdditionalInsured: string;
  daysToExpiry: number | null;
};

export type LotType =
  | "truck_trailer"
  | "general_storage"
  | "bobtail"
  | "drop_yard"
  | "acre";

export type LotStatus =
  | "available"
  | "available_soon"
  | "occupied"
  | "reserved"
  | "maintenance";

export type Lot = {
  id: string;
  propertyId: string;
  number: string;
  size: string;
  lotType: LotType;
  lotTypeLabel: string;
  monthlyRate: number;
  status: LotStatus;
  customerId?: string;
  customerName?: string;
  qbItemName?: string;
  acres?: number;
  /** available_soon — date space frees up */
  availableOn?: string;
  /** available — date it became vacant */
  vacantSince?: string;
  /** After vacate — who left (hover) */
  lastTenantName?: string;
};

export type GlobalSearchHit = {
  kind:
    | "customer"
    | "invoice"
    | "booking"
    | "collection"
    | "property"
    | "lot";
  id: string;
  label: string;
  detail: string;
  path: string;
  propertyId?: string;
};

export type CustomerDataStats = {
  active: number;
  archived: number;
  total: number;
  byProperty: Record<
    string,
    { label: string; customersActive: number; lotCount: number }
  >;
};

export type CustomerSummary = {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  propertyId: string;
  contractType: string;
  paymentStatus: "current" | "past_due" | "notice";
  balanceDue: number;
  securityDeposit: number;
  leaseStatus: string;
  insuranceOk: boolean;
  coiStatus?: CoiStatus;
  achEnabled: boolean;
  autoPull?: boolean;
  payMethod?: "card" | "ach";
  gateCode: string;
  isActive: boolean;
  lotNumbers: string[];
  hasAssignedLot: boolean;
  leaseStart?: string;
  leaseEnd?: string;
  /** When added to the system */
  createdAt?: string;
  lotIds?: string[];
  usesElectricity?: boolean;
  usesWater?: boolean;
  utilityRate?: number;
  achAuthOnFile?: boolean;
  achAuthSignedAt?: string;
  achAuthSource?: "signup" | "portal_form" | "staff";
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

export type PaymentApplication = {
  id: string;
  paymentId?: string;
  invoiceId: string;
  customerId: string;
  amount: number;
  createdAt: string;
};

export type CarlMoveOut = {
  id: string;
  customerId: string;
  moveOutDate: string;
  lotNumbers: string;
  depositAction?: string;
  createdAt: string;
};

export type CarlEmailLog = {
  id: string;
  customerId?: string;
  customerName: string;
  subject: string;
  sentTo: string;
  sentAt: string;
  status: string;
};

export type CarlQbSyncLog = {
  id: string;
  propertyId: string;
  syncType: string;
  status: string;
  summary: string;
  startedAt: string;
};

export type CarlSupportLog = {
  id: string;
  customerId?: string;
  customerName: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
};

export type CarlCancellation = {
  id: string;
  customerId?: string;
  customerName: string;
  lotNumbers: string;
  effectiveDate: string;
  reason?: string;
  status: string;
  createdAt: string;
};

export type CustomerDetail = CustomerSummary & {
  lotIds: string[];
  leaseStart: string;
  leaseEnd?: string;
  createdAt: string;
  portalLastLogin?: string;
  documents: {
    id: string;
    name: string;
    kind: string;
    uploadedAt: string;
    sizeKb: number;
    storagePath?: string;
    carlFileKey?: string;
    sourceFileName?: string;
    propertyId?: string;
  }[];
  notes?: string;
  property?: Property;
  lots: Lot[];
  invoices: Invoice[];
  payments: {
    id: string;
    amount: number;
    method: string;
    status: string;
    paidAt: string;
    reference?: string;
  }[];
  paymentApplications?: PaymentApplication[];
  moveOuts?: CarlMoveOut[];
  emailLogs?: CarlEmailLog[];
  supportLogs?: CarlSupportLog[];
  cancellations?: CarlCancellation[];
  qbSyncLogs?: CarlQbSyncLog[];
  lease?: {
    id: string;
    direction: LeaseDirection;
    lotNumbers: string[];
    monthlyRent: number;
    status: string;
    achEnabled: boolean;
    startDate: string;
    endDate?: string;
    renewalDate?: string;
    notificationLeadDays: number;
    termMonths?: number;
    stage?: LeaseStage;
    daysToRenewal: number | null;
    noticeDue: boolean;
    urgency: "overdue" | "due" | "upcoming" | "ok";
    notifyByDate?: string;
    notes?: string;
  };
  leases?: {
    id: string;
    propertyId: string;
    propertyName: string;
    address: string;
    legalEntityName: string;
    lotNumbers: string[];
    monthlyRent: number;
    startDate: string;
    renewalDate?: string;
    notificationLeadDays: number;
    status: string;
    notes?: string;
  }[];
  certificate: CertificateInfo;
};

export type InvoiceCollectionMethod = "ach_debit" | "send_invoice";

export type InvoiceLine = {
  id: string;
  description: string;
  itemType: string;
  quantity: number;
  rate: number;
  amount: number;
};

export type Invoice = {
  id: string;
  number?: string;
  quickbooksId?: string;
  customerId: string;
  propertyId: string;
  amount: number;
  balance?: number;
  status: "paid" | "open" | "overdue" | "partial";
  dueDate: string;
  issuedAt: string;
  customerName?: string;
  achEnabled?: boolean;
  collectionMethod?: InvoiceCollectionMethod;
  collectionLabel?: string;
  notes?: string;
  qbLastUpdatedAt?: string;
  pmsUpdatedAt?: string;
  lines?: InvoiceLine[];
};

export type CollectionStage =
  | "communicated"
  | "waiting"
  | "waiting_payment"
  | "payment_made";

export type AgingBucketKey =
  | "current"
  | "1_15"
  | "16_30"
  | "31_60"
  | "60_plus";

export type CollectionAccount = {
  id: string;
  customerId: string;
  customerName: string;
  propertyId: string;
  propertyName?: string;
  balance: number;
  daysOverdue: number;
  dueDate: string;
  invoiceCount: number;
  queue:
    | "need_email"
    | "need_text"
    | "owner_call"
    | "promised"
    | "dispute"
    | "notice"
    | "in_cure"
    | "lockout";
  stage: CollectionStage;
  stageLabel?: string;
  agingBucket?: AgingBucketKey;
  nextAction: string;
  emails: number;
  texts: number;
  calls: number;
  invoiceDeliveries?: number;
  invoiceOpens?: number;
  invoiceViews?: number;
  invoiceLastSent?: string;
};

export type CollectionsAgingSection = {
  key: AgingBucketKey;
  label: string;
  totalLabel: string;
  balance: number;
  accounts: CollectionAccount[];
};

export type CollectionsData = {
  yards: {
    propertyId: string;
    name: string;
    address: string;
    balance: number;
    invoiceCount: number;
  }[];
  totals: {
    openBalance: number;
    atRisk: number;
    accounts: number;
    emails: number;
  };
  sections: CollectionsAgingSection[];
  accounts: CollectionAccount[];
  asOf: string;
  intervalLabel: string;
  throughLabel: string;
};

export type DashboardProperty = {
  fullName?: string;
  id: string;
  name: string;
  address: string;
  legalEntityName?: string;
  occupancy: number;
  inventory: {
    occupied: number;
    available: number;
    reserved: number;
    total: number;
    availableSpots: string[];
  };
  money: {
    revenue30d: number;
    projectedMonthly: number;
    monthlyMortgage: number;
    projectedGrossMargin: number;
    overdue: number;
    overdueInvoices: number;
  };
  tenantHealth: {
    totalActive: number;
    goodStandingPct: number;
    pastDue: number;
    notice: number;
  };
  revenueTrend: number[];
};

export type DashboardData = {
  totals: {
    revenue30d: number;
    projectedMonthly: number;
    monthlyMortgage: number;
    projectedGrossMargin: number;
    overdue: number;
    occupied: number;
    available: number;
    totalLots: number;
    tenants: number;
  };
  properties: DashboardProperty[];
  newBookings: number;
  renewalsDue: number;
  coiIssues: number;
};

export type BookingVehicle = {
  make: string;
  color: string;
  truckNumber: string;
  licensePlate: string;
  submitLater: boolean;
};

export type BookingDecision =
  | "pending"
  | "approved"
  | "conditional"
  | "denied";

export type BookingCondition =
  | "escrow"
  | "bond"
  | "prepaid"
  | "coi_pending"
  | "deposit_hold";

export type Booking = {
  id: string;
  propertyId: string;
  propertyName?: string;
  lotType: LotType;
  lotTypeLabel: string;
  customerName: string;
  email: string;
  phone: string;
  status: "new" | "reserved" | "converted" | "cancelled";
  monthlyRate?: number;
  createdAt: string;
  notes?: string;
  lotId?: string;
  lotIds?: string[];
  lotNumbers?: string[];
  customerId?: string;
  productType?: "parking_spot" | "storage_acre";
  spotCount?: number;
  acreSize?: number;
  storageDescription?: string;
  leaseStart?: string;
  vehicles?: BookingVehicle[];
  docsSubmitLater?: boolean;
  wizardStep?: 1 | 2 | 3 | 4 | 5;
  paymentMethod?: "card" | "ach" | "pending";
  autoPullAgreed?: boolean;
  autoPullWaived?: boolean;
  missingPlates?: number;
  compliancePending?: boolean;
  decision?: BookingDecision;
  decisionLabel?: string;
  conditions?: BookingCondition[];
  decidedAt?: string;
  decisionNotes?: string;
  paymentRefunded?: boolean;
  refundNote?: string;
  referredBy?: string;
  portalStatus?: "not_invited" | "invited" | "active";
  portalReady?: boolean;
  gateCode?: string;
  portalInviteToken?: string;
  stepLabel?: string;
  stepsComplete?: number;
};

export type ComplianceQueueItem = {
  bookingId: string;
  customerName: string;
  email: string;
  propertyId: string;
  propertyName?: string;
  kind: "vehicle_plate" | "documents";
  detail: string;
  wizardStep?: 1 | 2 | 3 | 4 | 5;
};

export const endpoints = {
  login: (body: { username: string; password: string }) =>
    api<{ token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  me: () => api<AuthUser>("/auth/me"),
  updateProfile: (body: { name: string; email: string; phone?: string }) =>
    api<AuthUser>("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  updatePassword: (body: {
    currentPassword: string;
    newPassword: string;
  }) =>
    api<{ ok: boolean }>("/auth/password", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  dashboard: (propertyId?: string) =>
    api<DashboardData>(
      `/dashboard${propertyId ? `?propertyId=${propertyId}` : ""}`,
    ),
  properties: () => api<Property[]>("/properties"),
  lots: (propertyId?: string) =>
    api<Lot[]>(`/lots${propertyId ? `?propertyId=${propertyId}` : ""}`),
  yards: () => api<AddedYard[]>("/yards"),
  saveYard: (yard: AddedYard) =>
    api<AddedYard>(`/yards/${yard.id}`, {
      method: "PUT",
      body: JSON.stringify(yard),
    }),
  yardsArchived: () => api<AddedYard[]>(`/yards?archived=only`),
  yardsIncludingArchived: () => api<AddedYard[]>(`/yards?archived=include`),
  restoreYard: (id: string) =>
    api<{ ok: boolean; archived: boolean }>(`/yards/${id}/restore`, { method: "POST" }),
  restoreYardSpace: (yardId: string, spaceId: string) =>
    api<{ ok: boolean; archived: boolean }>(
      `/yards/${yardId}/spaces/${spaceId}/restore`,
      { method: "POST" },
    ),
  archiveYard: (id: string) =>
    api<{ ok: boolean; archived: boolean }>(`/yards/${id}/archive`, { method: "POST" }),
  archiveYardSpace: (yardId: string, spaceId: string) =>
    api<{ ok: boolean; archived: boolean }>(`/yards/${yardId}/spaces/${spaceId}/archive`, {
      method: "POST",
    }),
  patchLot: (
    id: string,
    body: {
      status?: LotStatus;
      monthlyRate?: number;
      customerId?: string | null;
      qbItemName?: string;
      availableOn?: string | null;
      vacantSince?: string | null;
    },
  ) =>
    api<Lot>(`/lots/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  customers: (params?: {
    propertyId?: string;
    q?: string;
    archive?: "only" | "all";
  }) => {
    const qs = new URLSearchParams();
    if (params?.propertyId) qs.set("propertyId", params.propertyId);
    if (params?.q) qs.set("q", params.q);
    if (params?.archive) qs.set("archive", params.archive);
    const q = qs.toString();
    return api<CustomerSummary[]>(`/customers${q ? `?${q}` : ""}`);
  },
  customerStats: () => api<CustomerDataStats>("/customers/stats"),
  globalSearch: (params: { q: string; propertyId?: string }) => {
    const qs = new URLSearchParams();
    qs.set("q", params.q);
    if (params.propertyId) qs.set("propertyId", params.propertyId);
    return api<GlobalSearchHit[]>(`/search?${qs}`);
  },
  customer: (id: string) => api<CustomerDetail>(`/customers/${id}`),
  archiveCustomer: (id: string) =>
    api<CustomerSummary>(`/customers/${id}/archive`, { method: "POST" }),
  restoreCustomer: (id: string) =>
    api<CustomerSummary>(`/customers/${id}/restore`, { method: "POST" }),
  collections: (params?: { propertyId?: string; queue?: string }) => {
    const qs = new URLSearchParams();
    if (params?.propertyId) qs.set("propertyId", params.propertyId);
    if (params?.queue) qs.set("queue", params.queue);
    const q = qs.toString();
    return api<CollectionsData>(`/collections${q ? `?${q}` : ""}`);
  },
  patchCollection: (
    id: string,
    body: {
      queue?: CollectionAccount["queue"];
      stage?: CollectionStage;
      nextAction?: string;
      logCall?: boolean;
      logEmail?: boolean;
    },
  ) =>
    api<CollectionAccount>(`/collections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  sendCollectionEmailsDue: (propertyId?: string) =>
    api<{ sent: number; accounts: CollectionAccount[] }>(
      `/collections/send-emails-due${propertyId ? `?propertyId=${propertyId}` : ""}`,
      { method: "POST" },
    ),
  invoices: (params?: {
    propertyId?: string;
    status?: string;
    collectionMethod?: InvoiceCollectionMethod;
  }) => {
    const qs = new URLSearchParams();
    if (params?.propertyId) qs.set("propertyId", params.propertyId);
    if (params?.status) qs.set("status", params.status);
    if (params?.collectionMethod)
      qs.set("collectionMethod", params.collectionMethod);
    const q = qs.toString();
    return api<Invoice[]>(`/invoices${q ? `?${q}` : ""}`);
  },
  bookings: (propertyId?: string) =>
    api<Booking[]>(
      `/bookings${propertyId ? `?propertyId=${propertyId}` : ""}`,
    ),
  createBooking: (body: {
    propertyId: string;
    lotType: LotType;
    customerName: string;
    email: string;
    phone: string;
    monthlyRate?: number;
    notes?: string;
    productType?: "parking_spot" | "storage_acre";
    spotCount?: number;
    acreSize?: number;
    storageDescription?: string;
    leaseStart?: string;
    vehicles?: BookingVehicle[];
    docsSubmitLater?: boolean;
    wizardStep?: 1 | 2 | 3 | 4 | 5;
    paymentMethod?: "card" | "ach" | "pending";
    autoPullAgreed?: boolean;
    lotId?: string;
    lotIds?: string[];
    referredBy?: string;
    lesseeName?: string;
    lesseeSignature?: string;
    guarantorName?: string;
    guarantorSignature?: string;
    signatureDate?: string;
  }) =>
    api<Booking>("/bookings", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patchBooking: (
    id: string,
    body: { autoPullWaived?: boolean; paymentMethod?: "card" | "ach" },
  ) =>
    api<Booking>(`/bookings/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  decideBooking: (
    id: string,
    body: {
      decision: "approve" | "conditional" | "deny";
      lotId?: string;
      conditions?: BookingCondition[];
      notes?: string;
      giveGateCode?: boolean;
    },
  ) =>
    api<{
      booking: Booking;
      customerId?: string;
      lotId?: string;
    }>(`/bookings/${id}/decide`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  inviteBookingPortal: (id: string) =>
    api<Booking>(`/bookings/${id}/invite-portal`, { method: "POST" }),
  sendPendingDigest: () =>
    api<{ sent: boolean; count: number; reason: string }>("/bookings/pending-digest", {
      method: "POST",
    }),
  portalAccount: (email: string) =>
    api<{ state: "new" | "invited" | "active" }>("/portal/account", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  portalHome: (email: string) =>
    api<PortalHome>(
      `/portal/home?email=${encodeURIComponent(email)}`,
    ),
  portalSavePlates: (body: {
    email: string;
    plates: { index: number; licensePlate: string }[];
  }) =>
    api<PortalHome>("/portal/plates", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  portalPay: (body: {
    email: string;
    invoiceId: string;
    amount: number;
    method: "card" | "ach";
    last4: string;
  }) =>
    api<{
      result: "paid" | "partial" | "declined";
      paid: number;
      stillDue: number;
      home: PortalHome;
    }>("/portal/pay", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  vendors: (propertyId?: string) =>
    api<Vendor[]>(`/vendors${propertyId && propertyId !== "all" ? `?propertyId=${propertyId}` : ""}`),
  saveVendor: (body: Omit<Vendor, "id">) =>
    api<Vendor>("/vendors", { method: "POST", body: JSON.stringify(body) }),
  patchCustomerUtilities: (
    id: string,
    body: { usesElectricity?: boolean; usesWater?: boolean; utilityRate?: number },
  ) =>
    api<CustomerDetail>(`/customers/${id}/utilities`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  portalAchAuth: (body: { email: string; agreed: boolean }) =>
    api<PortalHome>("/portal/ach-auth", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  portalAddSpace: (body: {
    email: string;
    lotId: string;
    plate?: string;
    chargeOnFile: boolean;
    agreed: boolean;
    lesseeName?: string;
    prepaid: boolean;
  }) =>
    api<{ number: string; monthlyRate: number }>("/portal/add-space", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  portalEditBooking: (body: {
    email: string;
    reference: string;
    phone?: string;
    storageDescription?: string;
    leaseStart?: string;
    paymentMethod?: "card" | "ach";
    docsSubmitLater?: boolean;
    vehicles?: {
      index: number;
      make?: string;
      color?: string;
      truckNumber?: string;
      licensePlate?: string;
      submitLater?: boolean;
    }[];
  }) =>
    api<PortalHome>("/portal/edit-booking", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  quickBooksStatus: () =>
    api<{
      ready: boolean;
      connected: boolean;
      message: string;
      intuitAppName: string;
      environment?: string;
      redirectUri?: string;
      autoSyncEnabled?: boolean;
      autoSyncCron?: string;
      lastSyncSummary?: string;
      connections?: {
        realmId: string;
        propertyId?: string;
        yardShortName?: string;
        environment: string;
        connectedAt: string;
        lastSyncAt?: string;
        lastSyncSummary?: string;
      }[];
      yards?: { propertyId: string; shortName: string; company: string }[];
      companies: {
        propertyId?: string;
        yard: string;
        company: string;
      }[];
    }>("/quickbooks/status"),
  quickBooksConnect: (propertyId?: string) =>
    api<{ authorizeUrl: string; redirectUri: string }>("/quickbooks/connect", {
      method: "POST",
      body: JSON.stringify(propertyId ? { propertyId } : {}),
    }),
  quickBooksDevConnect: () =>
    api<{
      ready: boolean;
      connected: boolean;
      message: string;
      intuitAppName: string;
      companies: { yard: string; company: string }[];
    }>("/quickbooks/dev-connect", { method: "POST" }),
  quickBooksSync: (propertyId?: string) =>
    api<{
      summary: string;
      errors?: { realmId: string; ok: boolean; error?: string }[];
    }>("/quickbooks/sync", {
      method: "POST",
      body: JSON.stringify(propertyId ? { propertyId } : {}),
    }),
  quickBooksPushPending: (propertyId?: string) =>
    api<{ attempted: number; pushed: number }>("/quickbooks/push-pending", {
      method: "POST",
      body: JSON.stringify(propertyId ? { propertyId } : {}),
    }),
  patchInvoice: (
    id: string,
    body: {
      dueDate?: string;
      issuedAt?: string;
      amount?: number;
      balance?: number;
      status?: Invoice["status"];
      notes?: string;
      lines?: {
        description: string;
        quantity: number;
        rate: number;
        amount: number;
        itemType?: string;
      }[];
    },
  ) =>
    api<{
      invoice: Invoice;
      hint?: string;
      qbSync?: { synced: boolean; skipped?: string; error?: string };
    }>(`/invoices/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  quickBooksDisconnect: (realmId: string) =>
    api<{ ok: boolean }>("/quickbooks/disconnect", {
      method: "POST",
      body: JSON.stringify({ realmId }),
    }),
  markCustomerAchAuth: (
    id: string,
    body: { onFile?: boolean; source?: "signup" | "portal_form" | "staff" },
  ) =>
    api<CustomerDetail>(`/customers/${id}/ach-auth`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patchCustomerBilling: (
    id: string,
    body: { autoPull?: boolean; payMethod?: "card" | "ach" },
  ) =>
    api<CustomerDetail>(`/customers/${id}/billing`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  sendCustomerInvoices: (id: string) =>
    api<CustomerDetail>(`/customers/${id}/send-invoices`, { method: "POST" }),
  portalUploadDocument: (body: {
    email: string;
    fileName: string;
    kind: "lease" | "insurance" | "other";
    contentBase64: string;
  }) =>
    api<PortalHome>("/portal/documents", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  portalLogin: (body: { email: string; password: string }) =>
    api<{
      ok: boolean;
      customerId: string;
      name: string;
      email: string;
      gateCode: string;
      propertyId: string;
    }>("/portal/login", { method: "POST", body: JSON.stringify(body) }),
  portalSetPassword: (body: {
    email: string;
    password: string;
    inviteToken: string;
  }) =>
    api<{
      ok: boolean;
      message: string;
      name: string;
      email: string;
      gateCode: string;
    }>("/portal/set-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  portalResetPassword: (body: { email: string }) =>
    api<{ ok: boolean; message: string; inviteToken?: string }>(
      "/portal/reset-password",
      { method: "POST", body: JSON.stringify(body) },
    ),
  convertBooking: (id: string, lotId: string) =>
    api<{ booking: Booking; customerId: string; lotId: string }>(
      `/bookings/${id}/convert`,
      { method: "POST", body: JSON.stringify({ lotId }) },
    ),
  complianceQueue: () =>
    api<ComplianceQueueItem[]>("/bookings/compliance-queue"),
  leases: (params?: { propertyId?: string; direction?: LeaseDirection }) => {
    const qs = new URLSearchParams();
    if (params?.propertyId) qs.set("propertyId", params.propertyId);
    if (params?.direction) qs.set("direction", params.direction);
    const q = qs.toString();
    return api<LeaseRecord[]>(`/leases${q ? `?${q}` : ""}`);
  },
  leaseRenewalsDue: (propertyId?: string) =>
    api<LeaseRecord[]>(
      `/leases/renewals-due${propertyId ? `?propertyId=${propertyId}` : ""}`,
    ),
  leaseSummary: (propertyId?: string) =>
    api<LeaseSummary>(
      `/leases/summary${propertyId ? `?propertyId=${propertyId}` : ""}`,
    ),
  patchLease: (
    id: string,
    body: {
      startDate?: string;
      endDate?: string;
      renewalDate?: string;
      notificationLeadDays?: number;
      termMonths?: number;
      monthlyRent?: number;
      status?: LeaseRecord["status"];
      stage?: LeaseStage;
      landlordName?: string;
      landlordContact?: string;
      landlordEmail?: string;
      notes?: string;
    },
  ) =>
    api<LeaseRecord>(`/leases/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  upsertCertificate: (
    customerId: string,
    body: {
      carrier: string;
      policyNumber: string;
      effectiveDate: string;
      expirationDate: string;
      additionalInsuredName: string;
      notes?: string;
      documentId?: string;
    },
  ) =>
    api<CertificateInfo>(`/customers/${customerId}/certificate`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  uploadDocument: (
    customerId: string,
    body: {
      fileName: string;
      kind: "lease" | "insurance" | "other";
      contentBase64: string;
      propertyId?: string;
    },
  ) =>
    api<{
      id: string;
      name: string;
      kind: string;
      uploadedAt: string;
      sizeKb: number;
      storagePath?: string;
    }>(`/customers/${customerId}/documents`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  notifications: (params?: {
    status?: "pending" | "sent" | "failed";
    propertyId?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.propertyId) qs.set("propertyId", params.propertyId);
    const q = qs.toString();
    return api<OpsNotification[]>(`/notifications${q ? `?${q}` : ""}`);
  },
  notificationSummary: (propertyId?: string) =>
    api<{ pending: number; sent: number; failed: number }>(
      `/notifications/summary${propertyId ? `?propertyId=${propertyId}` : ""}`,
    ),
  generateNotifications: (propertyId?: string) =>
    api<{ created: number; items: OpsNotification[] }>(
      `/notifications/generate${propertyId ? `?propertyId=${propertyId}` : ""}`,
      { method: "POST" },
    ),
  sendNotification: (id: string) =>
    api<OpsNotification>(`/notifications/${id}/send`, { method: "POST" }),
  sendAllNotifications: () =>
    api<OpsNotification[]>("/notifications/send-all", { method: "POST" }),
};

export type OpsNotification = {
  id: string;
  dedupeKey: string;
  kind: "lease_renewal" | "ops_renewal_alert" | "coi_issue";
  channel: "email" | "sms";
  status: "pending" | "sent" | "failed";
  propertyId: string;
  leaseId?: string;
  customerId?: string;
  toName: string;
  toAddress: string;
  subject: string;
  body: string;
  createdAt: string;
  sentAt?: string;
  error?: string;
};
