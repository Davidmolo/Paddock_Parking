/**
 * Wire Carl export CSVs into runtime-state: documents, invoices, payments, COI.
 * Run while the API is stopped.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  carlPdfFitsDoc,
} from "./carl-document-files.mjs";
import { uploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stateFile = join(root, "data", "runtime-state.json");
const exportDir = join(root, "data", "carl-export");
const uploadRoot = uploadsRoot(root);

const PROP = {
  "Paddock 16": "prop-16",
  "Paddock 325": "prop-325",
  "Paddock 6060": "prop-6060",
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value !== ""));
}

function table(name) {
  const rows = parseCsv(readFileSync(join(exportDir, name), "utf8"));
  const [headers, ...data] = rows;
  return data.map((cells) =>
    Object.fromEntries(headers.map((key, index) => [key, cells[index] ?? ""])),
  );
}

function tableOptional(name) {
  const path = join(exportDir, name);
  if (!existsSync(path)) return [];
  return table(name);
}

function pickCell(row, keys) {
  for (const key of keys) {
    if (row[key]?.trim()) return row[key].trim();
  }
  return "";
}

function findExportFile(row) {
  for (const value of Object.values(row)) {
    const text = String(value || "");
    const match = text.match(/files\/[^\s|,]+/);
    if (match) return match[0];
    if (text.includes("files\\")) return text.replace(/\\/g, "/").match(/files\/[^\s|,]+/)?.[0];
  }
  return "";
}

function norm(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLabel(name) {
  return String(name || "")
    .replace(/\s*\(Paddock[^)]+\)\s*$/i, "")
    .replace(/^Paddock\s+\d+\s*-\s*/i, "")
    .trim();
}

function money(value) {
  const n = Number(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function isoDate(value) {
  const text = String(value || "").trim();
  const dot = text.match(/^([A-Za-z]+)\.\s+(\d{1,2}),\s+(\d{4})/);
  if (dot) {
    const d = new Date(`${dot[1]} ${dot[2]}, ${dot[3]}`);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const plain = text.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
  if (plain) {
    const d = new Date(`${plain[1]} ${plain[2]}, ${plain[3]}`);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return "";
}

function docKind(type) {
  const text = String(type || "").toLowerCase();
  if (text === "lease") return "lease";
  if (text === "insurance") return "insurance";
  return "other";
}

function invoiceStatus(amount, balance, statusText, aging) {
  const status = String(statusText || "").toLowerCase();
  const age = String(aging || "").toLowerCase();
  if (balance <= 0.009 || status.includes("paid")) return "paid";
  if (balance < amount - 0.009) return "partial";
  if (age.includes("overdue") || age.includes("late")) return "overdue";
  return "open";
}

function payMethod(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("ach")) return "ach";
  if (text.includes("card") || text.includes("stripe")) return "card";
  if (text.includes("check")) return "check";
  if (text.includes("cash")) return "cash";
  return "check";
}

function payStatus(value) {
  return String(value || "").toLowerCase().includes("clear") ? "cleared" : "pending";
}

function verifiedCarlPath(storagePath, kind, name) {
  if (!storagePath || !existsSync(join(uploadRoot, storagePath))) return "";
  const full = join(uploadRoot, storagePath);
  if (!/\.pdf$/i.test(storagePath)) return storagePath;
  const buf = readFileSync(full);
  return carlPdfFitsDoc(buf, basename(storagePath), kind, name)
    ? storagePath
    : "";
}

function copyExport(rel, storagePath) {
  const src = join(exportDir, rel.replace(/\//g, "\\"));
  const dest = join(uploadRoot, storagePath.replace(/\//g, "\\"));
  if (!existsSync(src)) return false;
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  return true;
}

const state = JSON.parse(readFileSync(stateFile, "utf8"));
const customers = state.customers || [];
const byCarlId = new Map(
  customers
    .filter((row) => String(row.id).startsWith("carl-c-"))
    .map((row) => [String(row.id).replace(/^carl-c-/, ""), row]),
);
const byName = new Map();
for (const row of customers) {
  for (const key of [norm(row.name), norm(stripLabel(row.name)), norm(row.contactName)]) {
    if (key) byName.set(key, row);
  }
}

function customerForName(name) {
  for (const key of [norm(name), norm(stripLabel(name))]) {
    const hit = byName.get(key);
    if (hit) return hit;
  }
  return undefined;
}

const docRows = table("documents.csv");
const docsByCarl = new Map();
for (const row of docRows) {
  const carlId = String(row.customer_id || "");
  if (!docsByCarl.has(carlId)) docsByCarl.set(carlId, []);
  const rel = String(row.file || "").trim();
  const storagePath = rel ? rel.replace(/^files\//, "carl/").replace(/\\/g, "/") : "";
  if (storagePath) copyExport(rel, storagePath);
  const customer = byCarlId.get(carlId);
  const kind = docKind(row.type);
  const name = (() => {
    const file = storagePath.split("/").pop() || "";
    const label = (row.name || "").trim();
    if (/^\d+\s+photo\s*id\.pdf$/i.test(label) && file && !/\.pdf$/i.test(file)) {
      return decodeURIComponent(file);
    }
    if (/photo\s*id|dl_front/i.test(`${label} ${file}`)) return file || label;
    return label || file || "Document";
  })();
  const srcName = storagePath.split("/").pop() || "";
  const carlKey = rel
    ? rel.replace(/^files\//, "").replace(/\\/g, "/")
    : srcName
      ? `customer_documents/${carlId}/${srcName}`
      : "";
  docsByCarl.get(carlId).push({
    id: `carl-doc-${carlId}-${docsByCarl.get(carlId).length}`,
    name,
    kind,
    uploadedAt: customer?.leaseStart || "2020-01-01",
    storagePath: verifiedCarlPath(storagePath, kind, name),
    sourceFileName: srcName || undefined,
    carlFileKey: carlKey || undefined,
    propertyId: kind === "lease" ? customer?.propertyId : undefined,
  });
}

for (const [carlId, customer] of byCarlId) {
  const docs = (docsByCarl.get(carlId) || []).filter((doc) => doc.name);
  if (docs.length) customer.documents = docs;
}

const invoices = [];
for (const row of table("invoices.csv")) {
  const customer = customerForName(row.Customer);
  if (!customer) continue;
  const amount = money(row["Total amount"]);
  const balance = money(row["Balance due"]);
  invoices.push({
    id: `carl-inv-${row.id}`,
    number: row["Invoice number"] || row.id,
    customerId: customer.id,
    propertyId: PROP[row.Property] || customer.propertyId,
    amount,
    balance,
    status: invoiceStatus(amount, balance, row.Status, row.Aging),
    dueDate: isoDate(row["Due date"]) || isoDate(row["Date issued"]),
    issuedAt: isoDate(row["Date issued"]) || isoDate(row["Due date"]),
  });
}

const payments = [];
for (const row of table("payments.csv")) {
  const customer = customerForName(row.Customer);
  if (!customer) continue;
  payments.push({
    id: `carl-pay-${row.id}`,
    customerId: customer.id,
    amount: money(row.Amount),
    method: payMethod(row["Payment method"]),
    status: payStatus(row.Status),
    paidAt: isoDate(row["Payment date"]) || "2020-01-01",
    reference: row["Reference number"] || undefined,
  });
}

const certificates = [];
for (const row of table("insurance.csv")) {
  const customer = customerForName(row.Customer);
  if (!customer) continue;
  const file = String(row.File || "").split("|").pop()?.trim() || "";
  let documentId;
  if (file.startsWith("files/")) {
    const storagePath = file.replace(/^files\//, "carl/");
    copyExport(file, storagePath);
    const coiPath = verifiedCarlPath(
      storagePath,
      "insurance",
      "Certificate of insurance",
    );
    if (coiPath) {
      const doc = {
        id: `carl-ins-${row.id}`,
        name: "Certificate of insurance",
        kind: "insurance",
        uploadedAt: isoDate(row["Uploaded at"]) || "2020-01-01",
        storagePath: coiPath,
      };
      customer.documents = [...(customer.documents || []), doc];
      documentId = doc.id;
    }
  }
  certificates.push({
    id: `carl-coi-${row.id}`,
    customerId: customer.id,
    propertyId: customer.propertyId,
    carrier: row["Insurance company"] || "",
    policyNumber: row["Policy number"] || "",
    effectiveDate: customer.leaseStart || "2020-01-01",
    expirationDate: isoDate(row.Expiration) || "2099-12-31",
    additionalInsuredName: customer.name,
    documentId,
    notes: row.Status || undefined,
  });
}

const invoiceByNumber = new Map();
for (const inv of invoices) {
  if (inv.number) invoiceByNumber.set(String(inv.number), inv.id);
  invoiceByNumber.set(String(inv.id).replace(/^carl-inv-/, ""), inv.id);
}

const invoiceLines = [];
for (const row of table("invoice-lines.csv")) {
  const key = String(row.Invoice || "");
  const invoiceId =
    invoiceByNumber.get(key) ||
    invoiceByNumber.get(key.replace(/^Invoice\s+/i, "")) ||
    invoiceByNumber.get(key.match(/\d+$/)?.[0] || "");
  if (!invoiceId) continue;
  invoiceLines.push({
    id: `carl-line-${row.id}`,
    invoiceId,
    description: row.Description || "",
    itemType: row["Item type"] || "",
    quantity: money(row.Quantity),
    rate: money(row.Rate),
    amount: money(row.Amount),
  });
}

function leaseStatus(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("active")) return "active";
  if (text.includes("expired") || text.includes("terminated")) return "expired";
  return "pending";
}

const leases = [];
for (const row of table("leases.csv")) {
  const customer = customerForName(row["Tenant company name"]);
  if (!customer) continue;
  const lots = (state.lots || [])
    .filter((lot) => lot.customerId === customer.id)
    .map((lot) => lot.number);
  leases.push({
    id: `carl-lease-${row.id}`,
    direction: "tenant",
    propertyId: PROP[row["Lease property"]] || customer.propertyId,
    customerId: customer.id,
    lotNumbers: lots,
    startDate: isoDate(row["Start date"]) || customer.leaseStart || "2020-01-01",
    endDate: customer.leaseEnd,
    renewalDate: customer.leaseEnd,
    notificationLeadDays: 60,
    termMonths: undefined,
    monthlyRent: money(row.Rent),
    status: leaseStatus(row.Status),
    achEnabled: customer.achEnabled,
    notes: row["Term length display"] || undefined,
  });
}

for (const customer of customers) {
  if (!String(customer.id).startsWith("carl-c-")) continue;
  if (leases.some((lease) => lease.customerId === customer.id)) continue;
  if (!customer.lotIds?.length) continue;
  const lots = (state.lots || [])
    .filter((lot) => customer.lotIds.includes(lot.id))
    .map((lot) => lot.number);
  const rent = lots.length
    ? (state.lots || [])
        .filter((lot) => customer.lotIds.includes(lot.id))
        .reduce((sum, lot) => sum + (lot.monthlyRate || 0), 0)
    : 0;
  leases.push({
    id: `carl-ten-${customer.id}`,
    direction: "tenant",
    propertyId: customer.propertyId,
    customerId: customer.id,
    lotNumbers: lots,
    startDate: customer.leaseStart || "2020-01-01",
    endDate: customer.leaseEnd,
    renewalDate: customer.leaseEnd,
    notificationLeadDays: 60,
    monthlyRent: rent,
    status: customer.isActive ? "active" : "terminated",
    achEnabled: customer.achEnabled,
  });
}

function daysOverdue(dueDate) {
  const due = Date.parse(`${dueDate}T12:00:00`);
  if (Number.isNaN(due)) return 0;
  return Math.max(0, Math.floor((Date.now() - due) / 86400000));
}

const collections = [];
const buckets = new Map();
for (const inv of invoices) {
  if (inv.balance <= 0.009) continue;
  const customer = customers.find((row) => row.id === inv.customerId);
  if (!customer) continue;
  const hit =
    buckets.get(inv.customerId) ||
    {
      balance: 0,
      count: 0,
      maxDays: 0,
      dueDate: inv.dueDate,
    };
  hit.balance += inv.balance;
  hit.count += 1;
  const overdue = daysOverdue(inv.dueDate);
  hit.maxDays = Math.max(hit.maxDays, overdue);
  if (inv.dueDate < hit.dueDate) hit.dueDate = inv.dueDate;
  buckets.set(inv.customerId, hit);
}
for (const [customerId, hit] of buckets) {
  const customer = customers.find((row) => row.id === customerId);
  if (!customer) continue;
  collections.push({
    id: `carl-col-${customerId}`,
    customerId,
    customerName: customer.name,
    propertyId: customer.propertyId,
    balance: Math.round(hit.balance * 100) / 100,
    daysOverdue: hit.maxDays,
    dueDate: hit.dueDate,
    invoiceCount: hit.count,
    queue: hit.maxDays > 60 ? "owner_call" : hit.maxDays > 30 ? "notice" : "need_email",
    stage: "communicated",
    nextAction: hit.maxDays > 0 ? "Follow up on overdue balance" : "Invoice open",
    emails: 0,
    texts: 0,
    calls: 0,
  });
}

for (const customer of customers) {
  if (!String(customer.id).startsWith("carl-c-")) continue;
  const open = invoices.filter(
    (inv) => inv.customerId === customer.id && inv.balance > 0.009,
  );
  customer.balanceDue = open.reduce((sum, inv) => sum + inv.balance, 0);
  if (open.some((inv) => inv.status === "overdue")) customer.paymentStatus = "past_due";
  else if (customer.balanceDue <= 0) customer.paymentStatus = "current";
}

function nameFromPaymentCell(cell) {
  const match = String(cell || "").match(/from\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function invoiceIdFromCell(cell) {
  const match = String(cell || "").match(/Invoice\s+(\d+)/i);
  return match ? `carl-inv-${match[1]}` : "";
}

const paymentApplications = [];
for (const row of table("payment-applications.csv")) {
  const customer = customerForName(nameFromPaymentCell(row.Payment));
  const invoiceId = invoiceIdFromCell(row.Invoice);
  if (!customer || !invoiceId) continue;
  const amount = money(row["Amount applied"]);
  const payment = payments.find(
    (item) =>
      item.customerId === customer.id && Math.abs(item.amount - amount) < 0.02,
  );
  paymentApplications.push({
    id: `carl-papp-${row.id}`,
    paymentId: payment?.id,
    invoiceId,
    customerId: customer.id,
    amount,
    createdAt: isoDate(row["Created at"]) || "2020-01-01",
  });
}

const moveOuts = [];
for (const row of table("move-outs.csv")) {
  const customer = customerForName(row.Customer);
  if (!customer) continue;
  moveOuts.push({
    id: `carl-mo-${row.id}`,
    customerId: customer.id,
    moveOutDate: isoDate(row["Move out date"]) || "2020-01-01",
    lotNumbers: row["Lot numbers"] || "",
    depositAction: row["Deposit action"] || undefined,
    createdAt: isoDate(row["Created at"]) || "2020-01-01",
  });
}
for (const row of table("scheduled-move-outs.csv")) {
  const customer = customerForName(row.Customer);
  if (!customer) continue;
  moveOuts.push({
    id: `carl-smo-${row.id}`,
    customerId: customer.id,
    moveOutDate: isoDate(row["Move out date"]) || "2020-01-01",
    lotNumbers: row["Lot numbers"] || "",
    depositAction: row["Planned deposit action"] || undefined,
    createdAt: isoDate(row["Created at"]) || "2020-01-01",
  });
}

for (const row of tableOptional("ach-authorizations.csv")) {
  const customer = customerForName(
    pickCell(row, ["Customer", "customer", "Name", "Tenant", "Company"]),
  );
  if (!customer) continue;
  customer.achAuthOnFile = true;
  customer.achEnabled = true;
  const signed =
    isoDate(
      pickCell(row, [
        "Signed at",
        "Signed date",
        "Date",
        "Created at",
        "Effective date",
      ]),
    ) || customer.leaseStart;
  customer.achAuthSignedAt = signed || customer.achAuthSignedAt;
  customer.achAuthSource = customer.achAuthSource || "portal_form";
  const rel = findExportFile(row);
  if (rel) {
    const storagePath = rel.replace(/^files\//, "carl/ach/").replace(/\\/g, "/");
    copyExport(rel, storagePath);
    const name = "ACH authorization";
    const hasAch = (customer.documents || []).some(
      (doc) => norm(doc.name).includes("ach"),
    );
    const achPath = verifiedCarlPath(storagePath, "other", name);
    if (!hasAch && achPath) {
      customer.documents = [
        ...(customer.documents || []),
        {
          id: `carl-ach-${customer.id}`,
          name,
          kind: "other",
          uploadedAt: signed || "2020-01-01",
          storagePath: achPath,
        },
      ];
    }
  }
}

const supportLogs = [];
for (const row of tableOptional("support-requests.csv")) {
  const name = pickCell(row, ["Customer", "customer", "Name", "Tenant"]);
  const customer = customerForName(name);
  supportLogs.push({
    id: `carl-sup-${row.id || supportLogs.length + 1}`,
    customerId: customer?.id,
    customerName: name || pickCell(row, ["Subject", "Topic"]) || "Support",
    subject: pickCell(row, ["Subject", "Topic", "Type"]) || "Support request",
    body: pickCell(row, ["Message", "Details", "Body", "Description"]),
    status: pickCell(row, ["Status", "State"]) || "logged",
    createdAt:
      isoDate(pickCell(row, ["Created at", "Date", "Opened", "Submitted at"])) ||
      "2020-01-01",
  });
}

const cancellations = [];
for (const row of tableOptional("cancellations.csv")) {
  const name = pickCell(row, ["Customer", "customer", "Name", "Tenant"]);
  const customer = customerForName(name);
  cancellations.push({
    id: `carl-can-${row.id || cancellations.length + 1}`,
    customerId: customer?.id,
    customerName: name || "Customer",
    lotNumbers: pickCell(row, ["Lot numbers", "Lots", "Spaces", "Lot"]),
    effectiveDate:
      isoDate(
        pickCell(row, [
          "Effective date",
          "Cancellation date",
          "Move out date",
          "Date",
        ]),
      ) || "2020-01-01",
    reason: pickCell(row, ["Reason", "Notes", "Comment"]),
    status: pickCell(row, ["Status", "State"]) || "recorded",
    createdAt:
      isoDate(pickCell(row, ["Created at", "Date"])) || "2020-01-01",
  });
}

const emailLogs = [];
for (const row of table("emails.csv")) {
  const customer = customerForName(row.Customer);
  emailLogs.push({
    id: `carl-email-${row.id}`,
    customerId: customer?.id,
    customerName: row.Customer || "",
    subject: row.Subject || "",
    sentTo: row["Sent to"] || "",
    sentAt: isoDate(row["Sent at"]) || "2020-01-01",
    status: row.Status || "",
  });
}

for (const col of collections) {
  const priorEmails = emailLogs.filter(
    (row) => row.customerId === col.customerId,
  ).length;
  col.emails = priorEmails;
  col.invoiceDeliveries = Math.max(col.invoiceCount || 0, priorEmails, 1);
  col.invoiceOpens = Math.min(
    Math.max(col.invoiceCount || 0, priorEmails, 1),
    3,
  );
  col.invoiceViews = Math.max((col.invoiceCount || 0) + priorEmails, 1);
  col.invoiceLastSent = col.dueDate;
}

const qbSyncLogs = [];
for (const row of table("quickbooks-sync.csv")) {
  qbSyncLogs.push({
    id: `carl-qb-${row.id}`,
    propertyId: PROP[row.Property] || "prop-16",
    syncType: row["Sync type"] || "",
    status: row.Status || "",
    summary: row["Sync Results"] || "",
    startedAt: isoDate(row["Started at"]) || "2020-01-01",
  });
}

const keepDemo = (row) =>
  String(row.customerId) === "c-portal-demo" && !String(row.id).startsWith("carl-");

state.invoices = [...(state.invoices || []).filter(keepDemo), ...invoices];
state.payments = [...(state.payments || []).filter(keepDemo), ...payments];
state.invoiceLines = invoiceLines;
state.collections = collections;
state.certificates = [
  ...(state.certificates || []).filter((row) => !String(row.id).startsWith("carl-coi-")),
  ...certificates,
];
state.leases = [
  ...(state.leases || []).filter(
    (lease) =>
      lease.direction === "landlord" ||
      (lease.customerId === "c-portal-demo" && !String(lease.id).startsWith("carl-")),
  ),
  ...leases,
];
state.paymentApplications = paymentApplications;
state.moveOuts = moveOuts;
state.emailLogs = emailLogs;
state.qbSyncLogs = qbSyncLogs;
state.supportLogs = supportLogs;
state.cancellations = cancellations;

const PRACTICE_BOOKINGS = new Set(["bk1", "bk2", "bk3", "bk-demo"]);
state.bookings = (state.bookings || []).filter(
  (row) => !PRACTICE_BOOKINGS.has(row.id),
);
state.customers = (state.customers || []).filter(
  (row) => String(row.id).startsWith("carl-c-") || row.id === "c-portal-demo",
);
state.notifications = [];

writeFileSync(stateFile, JSON.stringify(state));
console.log(
  JSON.stringify({
    documentCustomers: [...byCarlId.keys()].filter((id) => docsByCarl.has(id)).length,
    invoices: invoices.length,
    invoiceLines: invoiceLines.length,
    payments: payments.length,
    paymentApplications: paymentApplications.length,
    moveOuts: moveOuts.length,
    emailLogs: emailLogs.length,
    supportLogs: supportLogs.length,
    cancellations: cancellations.length,
    qbSyncLogs: qbSyncLogs.length,
    certificates: certificates.length,
    leases: leases.length,
    collections: collections.length,
    unmatchedInvoices: table("invoices.csv").length - invoices.length,
    unmatchedPayments: table("payments.csv").length - payments.length,
  }),
);