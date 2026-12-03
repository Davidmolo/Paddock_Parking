/**
 * Report Carl document rows that still lack a verified file on disk.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  carlDocumentIntent,
  carlPdfFitsDoc,
} from "./carl-document-files.mjs";
import { uploadsRoot as resolveUploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const state = JSON.parse(
  readFileSync(join(root, "data", "runtime-state.json"), "utf8"),
);
const uploadsRoot = resolveUploadsRoot(root);

let verified = 0;
let missingFile = 0;
let mismatch = 0;
const samples = [];

for (const customer of state.customers || []) {
  for (const doc of customer.documents || []) {
    const path = doc.storagePath?.trim();
    if (!path) {
      missingFile += 1;
      if (samples.length < 15) {
        samples.push({ customer: customer.name, doc: doc.name, issue: "no_path" });
      }
      continue;
    }
    if (!existsSync(join(uploadsRoot, path))) {
      missingFile += 1;
      if (samples.length < 15) {
        samples.push({ customer: customer.name, doc: doc.name, issue: "missing_file" });
      }
      continue;
    }
    const buf = readFileSync(join(uploadsRoot, path));
    if (carlPdfFitsDoc(buf, basename(path), doc.kind, doc.name)) {
      verified += 1;
    } else {
      mismatch += 1;
      if (samples.length < 15) {
        samples.push({
          customer: customer.name,
          doc: doc.name,
          issue: "content_mismatch",
          path,
        });
      }
    }
  }
}

console.log(
  JSON.stringify(
    {
      verified,
      missingFile,
      mismatch,
      intentSummary: carlDocumentIntent("lease", "Lease Agreement"),
      samples,
    },
    null,
    2,
  ),
);