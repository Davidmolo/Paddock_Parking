/**
 * Attach Carl file keys + source filenames from all browser scrape logs.
 * Merges docs + insurance hrefs per Carl tenant id. Run with API stopped.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  carlFileKeyFromHref,
  carlSourceFileName,
} from "./carl-document-files.mjs";
import { uploadsRoot as resolveUploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stateFile = join(root, "data", "runtime-state.json");
const uploadsRoot = resolveUploadsRoot(root);
const logs = process.env.CARL_SCRAPE_LOGS || "C:/Users/123/.cursor/browser-logs";

function load(file) {
  return JSON.parse(readFileSync(file, "utf8")).result.value;
}

function scrapeFiles() {
  if (!existsSync(logs)) return [];
  return readdirSync(logs)
    .filter((name) => name.includes("cdp-response") && name.endsWith(".json"))
    .map((name) => join(logs, name));
}

const byCarl = new Map();
for (const file of scrapeFiles()) {
  let rows;
  try {
    rows = load(file);
  } catch {
    continue;
  }
  if (!Array.isArray(rows)) continue;
  for (const row of rows) {
    if (!row?.id || row.error) continue;
    const id = String(row.id);
    const prev = byCarl.get(id);
    const score = (item) =>
      (item?.docs?.length ?? 0) + (item?.insurance?.length ?? 0);
    if (!prev || score(row) > score(prev)) byCarl.set(id, row);
  }
}

function applyHref(entry, href, label) {
  if (!href?.trim()) return false;
  entry.carlFileKey = carlFileKeyFromHref(href);
  entry.sourceFileName = carlSourceFileName(href, label || entry.name);
  const carlId = entry.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  if (!carlId || !entry.sourceFileName) return true;
  const preferred = `carl/${carlId}/${entry.sourceFileName}`;
  if (!existsSync(join(uploadsRoot, preferred))) return true;
  const bad =
    entry.storagePath?.trim() &&
    !existsSync(join(uploadsRoot, entry.storagePath));
  if (!entry.storagePath?.trim() || bad) entry.storagePath = preferred;
  return true;
}

const state = JSON.parse(readFileSync(stateFile, "utf8"));
let docsUpdated = 0;
let insuranceUpdated = 0;

for (const customer of state.customers || []) {
  const carlId = customer.id?.match(/^carl-c-(\d+)$/)?.[1];
  if (!carlId) continue;
  const row = byCarl.get(carlId);
  if (!row) continue;

  for (const entry of customer.documents || []) {
    if (String(entry.id).startsWith(`carl-ins-${carlId}-`)) {
      const slot = Number(entry.id.split("-").pop());
      const src = row.insurance?.[slot];
      const href = src?.href || src?.file;
      if (href && applyHref(entry, href, src?.company || entry.name)) {
        insuranceUpdated += 1;
      }
      continue;
    }
    if (!String(entry.id).startsWith(`carl-doc-${carlId}-`)) continue;
    const slot = Number(entry.id.split("-").pop());
    const src = row.docs?.[slot];
    if (src?.href && applyHref(entry, src.href, src.name || entry.name)) {
      docsUpdated += 1;
    }
  }
}

writeFileSync(stateFile, JSON.stringify(state));
console.log(
  JSON.stringify({
    scrapeProfiles: byCarl.size,
    docsUpdated,
    insuranceUpdated,
    logFiles: scrapeFiles().length,
  }),
);