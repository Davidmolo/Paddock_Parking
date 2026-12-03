/**
 * One-time copy of Carl's admin customers, lots, and files into runtime-state.json.
 * Run only while the API is stopped, or the next save overwrites this file.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  basenameFromHref,
  carlDisplayName,
  carlFileKeyFromHref,
  carlPdfFitsDoc,
  carlSourceFileName,
  carlStoragePath,
  isPhotoIdHint,
} from "./carl-document-files.mjs";
import { uploadsRoot as resolveUploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const carlUploads = resolveUploadsRoot(root);
const stateFile = join(root, "data", "runtime-state.json");
const planFile = join(root, "src", "data", "site-plan-lots.ts");
const logs = "C:/Users/123/.cursor/browser-logs";
const listFile = join(logs, "cdp-response-Runtime.evaluate-2026-11-30T14-38-35-063Z.json");
const detailFiles = [
  join(logs, "cdp-response-Runtime.evaluate-2026-12-01T19-20-42-512Z.json"),
  join(logs, "cdp-response-Runtime.evaluate-2026-12-01T19-20-10-299Z.json"),
  join(logs, "cdp-response-Runtime.evaluate-2026-11-30T14-40-24-305Z.json"),
  join(logs, "cdp-response-Runtime.evaluate-2026-11-30T14-41-14-895Z.json"),
  join(logs, "cdp-response-Runtime.evaluate-2026-11-30T14-59-44-694Z.json"),
];
const exportDir = join(root, "data", "carl-export");

const PRACTICE_BOOKINGS = new Set(["bk1", "bk2", "bk3", "bk-demo"]);

const PROP = {
  "Paddock 16": "prop-16",
  "Paddock 325": "prop-325",
  "Paddock 6060": "prop-6060",
  3: "prop-16",
  2: "prop-325",
  1: "prop-6060",
};

const PRACTICE_LOTS = new Set([
  "elw-Lot1",
  "elw-Lot2",
  "elw-P-01",
  "elw-P-02",
  "elw-UnitedRental",
  "p325-B1",
  "p325-B2",
  "p325-Lot2",
  "p6060-1",
  "p6060-2",
  "p6060-LotA",
]);

function norm(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function money(value) {
  const n = Number(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function payStatus(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("past")) return "past_due";
  if (text.includes("notice")) return "notice";
  return "current";
}

function lotStatus(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("maint")) return "maintenance";
  if (text.includes("reserv")) return "reserved";
  if (text.includes("occup")) return "occupied";
  return "available";
}

function lotType(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("truck")) return "truck_trailer";
  if (text.includes("bob")) return "bobtail";
  if (text.includes("drop")) return "drop_yard";
  if (text.includes("acre")) return "acre";
  return "general_storage";
}

function docKind(value) {
  if (value === "lease") return "lease";
  if (value === "insurance") return "insurance";
  return "other";
}

function load(file) {
  return JSON.parse(readFileSync(file, "utf8")).result.value;
}

function planLots() {
  const text = readFileSync(planFile, "utf8");
  const lots = [];
  const re =
    /\{\s*id:\s*"([^"]+)",\s*propertyId:\s*"([^"]+)",\s*number:\s*"([^"]+)",\s*size:\s*"([^"]+)",\s*lotType:\s*"([^"]+)",\s*monthlyRate:\s*([0-9.]+),\s*status:\s*"([^"]+)"(?:,\s*acres:\s*([0-9.]+))?/g;
  for (const match of text.matchAll(re)) {
    lots.push({
      id: match[1],
      propertyId: match[2],
      number: match[3],
      size: match[4],
      lotType: match[5],
      monthlyRate: Number(match[6]),
      status: "available",
      acres: match[8] ? Number(match[8]) : undefined,
    });
  }
  return lots;
}

function mapNumber(propertyId, number, byKey) {
  const acre = String(number).match(/^Acreage\s+(\d+)$/i);
  if (acre && propertyId === "prop-16" && byKey.get(`${propertyId}|Lot ${acre[1]}`)) {
    return `Lot ${acre[1]}`;
  }
  return number;
}

function copyCarlExport(carlId, storagePath) {
  const fileName = basename(storagePath);
  const folder = join(exportDir, "files", carlId);
  const direct = join(folder, fileName);
  if (existsSync(direct)) {
    const full = join(carlUploads, storagePath);
    mkdirSync(dirname(full), { recursive: true });
    copyFileSync(direct, full);
    return true;
  }
  if (!existsSync(folder)) return false;
  const entries = readdirSync(folder);
  const hit =
    entries.find((name) => name === fileName) ||
    entries.find((name) => norm(name) === norm(fileName));
  if (!hit) return false;
  const full = join(carlUploads, storagePath);
  mkdirSync(dirname(full), { recursive: true });
  copyFileSync(join(folder, hit), full);
  return true;
}

function storeCarlPdf(buf, full, kind, labelName) {
  if (!carlPdfFitsDoc(buf, basename(full), kind, labelName)) return false;
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, buf);
  return true;
}

async function saveFile(href, storagePath, carlId, kind, labelName) {
  const full = join(carlUploads, storagePath);
  if (href) {
    try {
      const res = await fetch(href);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length >= 32 && storeCarlPdf(buf, full, kind, labelName)) {
          return true;
        }
      }
    } catch {
      /* signed URLs may expire — fall back to export bundle */
    }
  }
  if (!copyCarlExport(carlId, storagePath)) return false;
  const copied = readFileSync(full);
  if (!carlPdfFitsDoc(copied, basename(full), kind, labelName)) {
    try {
      unlinkSync(full);
    } catch {
      /* ignore */
    }
    return false;
  }
  return true;
}

async function pool(items, size, task) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      await task(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: size }, worker));
}

const list = load(listFile);
const detailById = new Map();
for (const file of detailFiles) {
  for (const row of load(file)) {
    const id = String(row.id);
    const prev = detailById.get(id);
    const score = (item) =>
      (item?.docs?.length ?? 0) + (item?.insurance?.length ?? 0);
    if (!prev || score(row) > score(prev)) detailById.set(id, row);
  }
}
const details = [...detailById.values()];
const listById = new Map(list.customers.map((row) => [String(row.id), row]));
const plans = planLots();
const planByKey = new Map(plans.map((lot) => [`${lot.propertyId}|${lot.number}`, lot]));

const carlLots = list.lots.map((row) => {
  const propertyId = PROP[row.cells[1]];
  const rawNumber = row.cells[2];
  const number = mapNumber(propertyId, rawNumber, planByKey);
  const plan = planByKey.get(`${propertyId}|${number}`);
  return {
    carlId: String(row.id),
    propertyId,
    number,
    rawNumber,
    lotType: lotType(row.cells[3]),
    monthlyRate: money(row.cells[4]) || plan?.monthlyRate || 0,
    status: lotStatus(row.cells[5] || row.cells[9]),
    qbItemName: row.cells[6] || undefined,
    plan,
    label: norm(`${row.cells[1]} - ${rawNumber.startsWith("Lot ") ? rawNumber : `Lot ${rawNumber}`}`),
    labelPlain: norm(`${row.cells[1]} - ${rawNumber}`),
  };
});
const lotByCarl = new Map(carlLots.map((lot) => [lot.carlId, lot]));

const stays = list.stays.map((row) => {
  const period = String(row.cells[3] || "");
  const [start, end] = period.split("→").map((part) => part.trim());
  return {
    label: norm(row.cells[1]),
    customer: row.cells[2],
    start: start || "",
    end: end && end !== "present" ? end : "",
    rate: money(row.cells[4]),
    current: norm(row.cells[7]) === "current",
  };
});

function stayFor(lot) {
  return stays.find((stay) => stay.current && (stay.label === lot.label || stay.label === lot.labelPlain));
}

const customers = details.map((row) => {
  const listed = listById.get(String(row.id));
  const cells = listed?.cells || [];
  const lotLinks = (row.lots || []).map((item) => String(item).split("|")[0]).filter((id) => lotByCarl.has(id));
  return {
    carlId: String(row.id),
    id: `carl-c-${row.id}`,
    name: row.name || cells[1] || "Customer",
    contactName: row.contact || row.name || "",
    email: row.email || "",
    phone: row.phone || "",
    propertyId: PROP[row.property] || PROP[cells[2]] || "prop-16",
    contractType: row.contract === "month_to_month" ? "month_to_month" : "fixed",
    paymentStatus: payStatus(cells[4]),
    balanceDue: money(cells[5]),
    securityDeposit: money(row.deposit || cells[6]),
    leaseStatus: row.contract === "month_to_month" ? "Month to month" : "Fixed term",
    insuranceOk: (row.insurance || []).length > 0,
    achEnabled: /✓|✔/.test(cells[9] || ""),
    achAuthOnFile: /✓|✔/.test(cells[9] || ""),
    gateCode: row.gate && row.gate !== "-" ? String(row.gate) : "",
    isActive: row.active === "1",
    lotIds: lotLinks,
    leaseStart: row.start || "",
    leaseEnd: row.end || "",
    createdAt: row.start || "2020-01-01",
    documents: row.docs || [],
    insurance: row.insurance || [],
    notes: row.qb ? `QuickBooks ${row.qb}` : "",
  };
});

for (const lot of carlLots) {
  const stay = stayFor(lot);
  if (stay?.rate) lot.monthlyRate = stay.rate;
  if (stay?.current) lot.status = "occupied";
  const claimants = customers.filter((customer) => customer.lotIds.includes(lot.carlId) && customer.isActive);
  const named = stay ? claimants.find((customer) => norm(customer.name) === norm(stay.customer)) : undefined;
  const chosen = named || claimants[0];
  if (chosen && lot.status === "occupied") {
    lot.customerId = chosen.id;
    if (stay?.start && !chosen.leaseStart) chosen.leaseStart = stay.start;
    if (stay?.end && chosen.lotIds.length === 1 && !chosen.leaseEnd) chosen.leaseEnd = stay.end;
  } else {
    lot.customerId = undefined;
    if (lot.status === "occupied") lot.status = "available";
  }
}

const usedPlanIds = new Set();
const importedLots = [];
for (const lot of carlLots) {
  const plan = lot.plan && !usedPlanIds.has(lot.plan.id) ? lot.plan : undefined;
  if (plan) usedPlanIds.add(plan.id);
  const acres = plan?.acres ?? (lot.rawNumber.match(/([\d.]+)\s*acre/i) ? Number(lot.rawNumber.match(/([\d.]+)\s*acre/i)[1]) : undefined);
  importedLots.push({
    id: plan?.id || `carl-l-${lot.carlId}`,
    propertyId: lot.propertyId,
    number: plan?.number || lot.rawNumber,
    size: plan?.size || lot.lotType.replaceAll("_", " "),
    lotType: plan?.lotType || lot.lotType,
    monthlyRate: lot.monthlyRate,
    status: lot.customerId ? "occupied" : lot.status,
    customerId: lot.customerId,
    qbItemName: lot.qbItemName,
    acres,
  });
}

for (const customer of customers) {
  customer.lotIds = importedLots.filter((lot) => lot.customerId === customer.id).map((lot) => lot.id);
}

const downloads = [];
for (const customer of customers) {
  const hrefs = new Set();
  for (const doc of customer.documents) {
    const href = doc.href?.trim();
    if (!href) continue;
    if (hrefs.has(href) && (doc.type === "id" || isPhotoIdHint(doc.name))) {
      doc.href = "";
    } else hrefs.add(href);
  }

  const docs = [];
  customer.documents.forEach((doc, index) => {
    const kind = docKind(doc.type);
    const storagePath = carlStoragePath(
      customer.carlId,
      doc.href,
      doc.name,
      kind,
    );
    docs.push({
      id: `carl-doc-${customer.carlId}-${index}`,
      name: carlDisplayName(doc.name, doc.href),
      kind,
      uploadedAt: customer.leaseStart || "2026-01-01",
      storagePath: "",
      href: doc.href || "",
      carlFileKey: carlFileKeyFromHref(doc.href),
      sourceFileName: carlSourceFileName(doc.href, doc.name),
      propertyId: kind === "lease" ? customer.propertyId : undefined,
      pending: storagePath,
    });
    if (doc.href) downloads.push(docs[docs.length - 1]);
  });
  customer.insurance.forEach((doc, index) => {
    const storagePath = carlStoragePath(
      customer.carlId,
      doc.href,
      doc.company ? `Insurance - ${doc.company}` : "Insurance certificate",
      "insurance",
    );
    const item = {
      id: `carl-ins-${customer.carlId}-${index}`,
      name: doc.company ? `Insurance - ${doc.company}` : "Insurance certificate",
      kind: "insurance",
      uploadedAt: doc.expires || customer.leaseStart || "2026-01-01",
      storagePath: "",
      href: doc.href || "",
      carlFileKey: carlFileKeyFromHref(doc.href),
      sourceFileName: carlSourceFileName(doc.href, doc.name),
      pending: storagePath,
    };
    docs.push(item);
    if (doc.href) downloads.push(item);
  });
  customer.documents = docs;
}

let savedFiles = 0;
await pool(downloads, 6, async (doc) => {
  const carlId = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  const ok = await saveFile(
    doc.href,
    doc.pending,
    carlId,
    doc.kind,
    doc.name,
  );
  if (ok) {
    doc.storagePath = doc.pending;
    savedFiles += 1;
  }
});

const state = JSON.parse(readFileSync(stateFile, "utf8"));
const importedCustomers = customers.map((customer) => ({
  id: customer.id,
  name: customer.name,
  contactName: customer.contactName,
  email: customer.email,
  phone: customer.phone,
  propertyId: customer.propertyId,
  contractType: customer.contractType,
  paymentStatus: customer.paymentStatus,
  balanceDue: customer.balanceDue,
  securityDeposit: customer.securityDeposit,
  leaseStatus: customer.leaseStatus,
  insuranceOk: customer.insuranceOk,
  achEnabled: customer.achEnabled,
  achAuthOnFile: customer.achAuthOnFile,
  gateCode: customer.gateCode,
  isActive: customer.isActive,
  lotIds: [...new Set(customer.lotIds)],
  leaseStart: customer.leaseStart,
  leaseEnd: customer.leaseEnd || undefined,
  createdAt: customer.createdAt,
  documents: customer.documents
    .map(({ href, pending, ...doc }) => doc)
    .filter((doc) => doc.name),
  notes: customer.notes || undefined,
}));

const claimed = new Set(importedLots.map((lot) => lot.id));
const cleared = plans
  .filter((lot) => PRACTICE_LOTS.has(lot.id) && !claimed.has(lot.id))
  .map((lot) => ({ ...lot, status: "available" }));

const portalDemo = (state.customers || []).find((row) => row.id === "c-portal-demo");
state.customers = [
  ...(portalDemo ? [portalDemo] : []),
  ...importedCustomers,
];
state.bookings = (state.bookings || []).filter(
  (row) => !PRACTICE_BOOKINGS.has(row.id),
);
state.lots = [
  ...(state.lots || []).filter((row) => !String(row.id).startsWith("carl-l-") && !claimed.has(row.id) && !PRACTICE_LOTS.has(row.id)),
  ...importedLots.map((lot) => {
    const next = { ...lot };
    if (!next.customerId) delete next.customerId;
    if (!next.qbItemName) delete next.qbItemName;
    if (next.acres == null) delete next.acres;
    return next;
  }),
  ...cleared,
];

writeFileSync(stateFile, JSON.stringify(state));
console.log(JSON.stringify({
  customers: importedCustomers.length,
  active: importedCustomers.filter((row) => row.isActive).length,
  withLots: importedCustomers.filter((row) => row.lotIds.length).length,
  lots: importedLots.length,
  onMap: importedLots.filter((lot) => !String(lot.id).startsWith("carl-l-")).length,
  files: savedFiles,
  fileAttempts: downloads.length,
}));
