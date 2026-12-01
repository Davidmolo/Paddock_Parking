import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { basenameFromHref } from "./carl-document-files.mjs";

const logs = "C:/Users/123/.cursor/browser-logs";
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "carl-export");
const fileDir = join(outDir, "files");

function load(name) {
  return JSON.parse(readFileSync(join(logs, name), "utf8")).result.value;
}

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

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function writeCsv(name, headers, rows) {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) lines.push(headers.map((_, index) => csvEscape(row[index] ?? "")).join(","));
  writeFileSync(join(outDir, name), lines.join("\r\n"));
  return rows.length;
}

function writeTable(name, table) {
  return writeCsv(name, table.headers, table.rows);
}

function safe(name) {
  return String(name || "file").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "file";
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

mkdirSync(fileDir, { recursive: true });

const official = load("cdp-response-Runtime.evaluate-2026-11-30T14-56-55-928Z.json");
const customerRows = parseCsv(official.customers);
const lotRows = parseCsv(official.lots);
const customerHeader = customerRows.shift();
const lotHeader = lotRows.shift();

const list = load("cdp-response-Runtime.evaluate-2026-11-30T14-38-35-063Z.json");
const listById = new Map(list.customers.map((row) => [String(row.id), row.cells]));
const docs = [
  ...load("cdp-response-Runtime.evaluate-2026-12-01T19-20-42-512Z.json"),
  ...load("cdp-response-Runtime.evaluate-2026-12-01T19-20-10-299Z.json"),
];
const docsById = new Map(docs.map((row) => [String(row.id), row]));

const downloads = [];
const documentRows = [];
for (const person of docs) {
  const folder = join(fileDir, String(person.id));
  const seenHref = new Set();
  (person.docs || []).forEach((doc, index) => {
    if (doc.href && seenHref.has(doc.href)) {
      if (doc.type === "id" || /photo\s*id/i.test(doc.name || "")) doc.href = "";
    } else if (doc.href) seenHref.add(doc.href);
    const ext =
      basenameFromHref(doc.href).match(/\.[a-z0-9]+$/i)?.[0] || ".pdf";
    const filename = `${index + 1} ${safe(doc.name)}${ext}`;
    const relative = `files/${person.id}/${filename}`;
    documentRows.push([person.id, person.name, doc.type, doc.name, doc.href ? relative : ""]);
    if (doc.href) downloads.push({ href: doc.href, dest: join(folder, filename) });
  });
}

let saved = 0;
let failed = 0;
await pool(downloads, 6, async (item) => {
  try {
    const res = await fetch(item.href);
    if (!res.ok) {
      failed += 1;
      return;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 32) {
      failed += 1;
      return;
    }
    mkdirSync(dirname(item.dest), { recursive: true });
    writeFileSync(item.dest, buf);
    saved += 1;
  } catch {
    failed += 1;
  }
});

const extra = ["payment_status", "balance_due", "lease_status_label", "insurance_on_file", "ach_on_file", "assigned_lots", "files"];
const merged = customerRows.map((row) => {
  const id = row[0];
  const cells = listById.get(id) || [];
  const detail = docsById.get(id);
  const files = (detail?.docs || []).filter((doc) => doc.href).length;
  return [
    ...row,
    cells[4] || "",
    cells[5] || "",
    cells[7] || "",
    cells[8] || "",
    cells[9] || "",
    (detail?.lots || []).join("; "),
    files ? `files/${id}/` : "",
  ];
});

const counts = {
  customers: writeCsv("customers.csv", [...customerHeader, ...extra], merged),
  lots: writeCsv("lots.csv", lotHeader, lotRows),
  documents: writeCsv("documents.csv", ["customer_id", "customer_name", "type", "name", "file"], documentRows),
  filesSaved: saved,
  filesFailed: failed,
};

const invoices = load("cdp-response-Runtime.evaluate-2026-11-30T14-57-27-802Z.json");
counts.invoices = writeTable("invoices.csv", invoices);
const money = load("cdp-response-Runtime.evaluate-2026-11-30T14-57-44-417Z.json");
counts.payments = writeTable("payments.csv", money.payments);
counts.paymentApplications = writeTable("payment-applications.csv", money.applications);
const lines = load("cdp-response-Runtime.evaluate-2026-11-30T14-57-53-789Z.json");
counts.invoiceLines = writeTable("invoice-lines.csv", lines);
const rest = load("cdp-response-Runtime.evaluate-2026-11-30T14-58-18-926Z.json");
const names = {
  stays: "lot-stays.csv",
  leases: "leases.csv",
  insurance: "insurance.csv",
  ach: "ach-authorizations.csv",
  moveouts: "move-outs.csv",
  scheduled: "scheduled-move-outs.csv",
  cancellations: "cancellations.csv",
  support: "support-requests.csv",
  emails: "emails.csv",
  quickbooks: "quickbooks-sync.csv",
};
for (const [key, filename] of Object.entries(names)) {
  if (!rest[key] || !rest[key].rows?.length) continue;
  counts[key] = writeTable(filename, rest[key]);
}

writeFileSync(join(outDir, "counts.json"), JSON.stringify(counts, null, 2));
console.log(JSON.stringify(counts));
