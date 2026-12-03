/**
 * After browser scrape JSON lands in browser-logs, merge accurate docs into
 * runtime-state and re-download files. API must be stopped.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  basenameFromHref,
  carlDisplayName,
  carlPdfFitsDoc,
  carlStoragePath,
  isPhotoIdHint,
} from "./carl-document-files.mjs";
import { uploadsRoot as resolveUploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stateFile = join(root, "data", "runtime-state.json");
const uploadsRoot = resolveUploadsRoot(root);
const logs = "C:/Users/123/.cursor/browser-logs";

const scrapeFiles = process.argv.slice(2);
if (!scrapeFiles.length) {
  console.error(
    "Usage: node rescrape-carl-documents.mjs <browser-log-json> [...]",
  );
  process.exit(1);
}

function load(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return raw.result?.value ?? raw;
}

function docKind(type) {
  if (type === "lease") return "lease";
  if (type === "insurance") return "insurance";
  return "other";
}

async function saveFile(href, storagePath, kind, name) {
  const full = join(uploadsRoot, storagePath);
  if (!href) return false;
  try {
    const res = await fetch(href);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 32) return false;
    if (
      /\.pdf$/i.test(storagePath) &&
      !carlPdfFitsDoc(buf, basename(full), kind, name)
    ) {
      return false;
    }
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, buf);
    return true;
  } catch {
    return false;
  }
}

const byId = new Map();
for (const file of scrapeFiles) {
  const path = file.includes(":") || file.startsWith("/") ? file : join(logs, file);
  for (const row of load(path)) {
    if (!row?.id || row.error) continue;
    byId.set(String(row.id), row);
  }
}

const state = JSON.parse(readFileSync(stateFile, "utf8"));
let customersTouched = 0;
let docsUpdated = 0;
let filesSaved = 0;
const downloads = [];

for (const customer of state.customers || []) {
  const carlId = customer.id?.match(/^carl-c-(\d+)$/)?.[1];
  if (!carlId) continue;
  const row = byId.get(carlId);
  if (!row?.docs?.length) continue;

  const hrefs = new Set();
  const docs = [];
  row.docs.forEach((doc, index) => {
    let href = doc.href?.trim() || "";
    if (href && hrefs.has(href) && (doc.type === "id" || isPhotoIdHint(doc.name))) {
      href = "";
    } else if (href) hrefs.add(href);

    const kind = docKind(doc.type);
    const storagePath = carlStoragePath(carlId, href, doc.name, kind);
    const id = `carl-doc-${carlId}-${index}`;
    const prev = (customer.documents || []).find((d) => d.id === id);
    const entry = {
      id,
      name: carlDisplayName(doc.name, href),
      kind,
      uploadedAt: prev?.uploadedAt || customer.leaseStart || customer.createdAt || "2026-01-01",
      storagePath: "",
      propertyId: kind === "lease" ? customer.propertyId : undefined,
    };
    if (href) downloads.push({ href, storagePath, entry, kind, name: entry.name });
    else if (prev?.storagePath && existsSync(join(uploadsRoot, prev.storagePath))) {
      const buf = readFileSync(join(uploadsRoot, prev.storagePath));
      if (carlPdfFitsDoc(buf, basename(prev.storagePath), kind, entry.name)) {
        entry.storagePath = prev.storagePath;
      }
      entry.name = carlDisplayName(doc.name, href) || prev.name;
    }
    docs.push(entry);
  });

  customer.documents = docs;
  customersTouched += 1;
  docsUpdated += docs.length;
}

let cursor = 0;
async function worker() {
  while (cursor < downloads.length) {
    const item = downloads[cursor++];
    if (await saveFile(item.href, item.storagePath, item.kind, item.name)) {
      item.entry.storagePath = item.storagePath;
      filesSaved += 1;
    }
  }
}
await Promise.all(Array.from({ length: 8 }, () => worker()));

writeFileSync(stateFile, JSON.stringify(state));
console.log(
  JSON.stringify({
    scrapeCustomers: byId.size,
    customersTouched,
    docsUpdated,
    filesSaved,
    downloads: downloads.length,
  }),
);