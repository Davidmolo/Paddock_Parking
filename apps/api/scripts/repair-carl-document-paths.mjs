/**
 * Fix Carl document storagePath, quarantine mislabeled PDFs, dedupe ACH clones.
 * Run while API is stopped.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  carlDocumentIntent,
  carlPdfFitsDoc,
  sniffCarlPdfBuffer,
} from "./carl-document-files.mjs";
import { uploadsRoot as resolveUploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stateFile = join(root, "data", "runtime-state.json");
const uploadsRoot = resolveUploadsRoot(root);

function sha(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function achDigests(carlId) {
  const set = new Set();
  const dir = join(uploadsRoot, "carl", carlId);
  if (!existsSync(dir)) return set;
  for (const file of readdirSync(dir)) {
    if (!/\.pdf$/i.test(file)) continue;
    const buf = readFileSync(join(dir, file));
    if (sniffCarlPdfBuffer(buf, file) === "ach") set.add(sha(buf));
  }
  return set;
}

function fits(buf, file, doc, digests) {
  const intent = carlDocumentIntent(doc.kind, doc.name);
  if (intent === "lease" && digests.has(sha(buf))) return false;
  return carlPdfFitsDoc(buf, file, doc.kind, doc.name);
}

function pickAlternate(doc, digests) {
  const carlId = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  if (!carlId) return "";
  const dir = join(uploadsRoot, "carl", carlId);
  if (!existsSync(dir)) return "";
  const intent = carlDocumentIntent(doc.kind, doc.name);
  const scored = [];
  for (const file of readdirSync(dir)) {
    if (file.startsWith(".")) continue;
    const rel = `carl/${carlId}/${file}`;
    if (rel === doc.storagePath) continue;
    if (intent === "lease" && /ach/i.test(file) && !/\blease\b/i.test(file)) {
      continue;
    }
    const full = join(dir, file);
    const buf = readFileSync(full);
    if (!/\.pdf$/i.test(file)) {
      if (/photo\s*id|driver/i.test(doc.name)) scored.push({ rel, size: buf.length, lease: 0 });
      continue;
    }
    if (!fits(buf, file, doc, digests)) continue;
    scored.push({
      rel,
      size: buf.length,
      lease: /\blease\b/i.test(file) ? 1 : 0,
    });
  }
  scored.sort((a, b) => b.lease - a.lease || b.size - a.size);
  return scored[0]?.rel ?? "";
}

function quarantine(carlId, file) {
  const from = join(uploadsRoot, "carl", carlId, file);
  if (!existsSync(from)) return;
  const destDir = join(uploadsRoot, "carl", carlId, ".quarantine");
  mkdirSync(destDir, { recursive: true });
  const dest = join(destDir, file);
  try {
    renameSync(from, dest);
  } catch {
    /* already moved */
  }
}

const state = JSON.parse(readFileSync(stateFile, "utf8"));
let fixed = 0;
let cleared = 0;
let ok = 0;
let quarantined = 0;

for (const customer of state.customers || []) {
  const carlId = customer.id?.match(/^carl-c-(\d+)$/)?.[1];
  for (const doc of customer.documents || []) {
    const path = doc.storagePath?.trim();
    if (!path || !existsSync(join(uploadsRoot, path))) {
      if (path) {
        doc.storagePath = "";
        cleared += 1;
      }
      continue;
    }
    const file = basename(path);
    const buf = readFileSync(join(uploadsRoot, path));
    const digests = carlId ? achDigests(carlId) : new Set();
    if (fits(buf, file, doc, digests)) {
      ok += 1;
      continue;
    }
    const alt = pickAlternate(doc, digests);
    if (alt) {
      doc.storagePath = alt;
      fixed += 1;
      if (carlId && /\.pdf$/i.test(file)) quarantine(carlId, file);
      quarantined += 1;
    } else {
      doc.storagePath = "";
      cleared += 1;
      if (carlId && /\.pdf$/i.test(file)) quarantine(carlId, file);
      quarantined += 1;
    }
  }

  if (!carlId) continue;
  const dir = join(uploadsRoot, "carl", carlId);
  if (!existsSync(dir)) continue;
  const byHash = new Map();
  for (const file of readdirSync(dir)) {
    if (!/\.pdf$/i.test(file) || file.startsWith(".")) continue;
    const buf = readFileSync(join(dir, file));
    const digest = sha(buf);
    if (!byHash.has(digest)) byHash.set(digest, []);
    byHash.get(digest).push(file);
  }
  for (const files of byHash.values()) {
    if (files.length < 2) continue;
    const ach = files.filter((f) => sniffCarlPdfBuffer(readFileSync(join(dir, f)), f) === "ach");
    const rest = files.filter((f) => !ach.includes(f));
    for (const file of rest) {
      const buf = readFileSync(join(dir, file));
      if (ach.length && sniffCarlPdfBuffer(buf, file) === "ach") {
        quarantine(carlId, file);
        quarantined += 1;
      }
    }
  }
}

writeFileSync(stateFile, JSON.stringify(state));
console.log(JSON.stringify({ ok, fixed, cleared, quarantined }));