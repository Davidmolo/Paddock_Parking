import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { CustomerDocument } from './seed.js';
import { carlDocumentLabel, resolveCarlDocumentPath } from './carl-document-display.js';
import { enrichCarlDocumentMeta } from './carl-source.js';
import { verifiedCarlStoragePath } from './carl-document-verify.js';

export function presentCarlDocument(
  doc: CustomerDocument,
  uploadsRoot: string,
  customerName = '',
): CustomerDocument {
  const meta = enrichCarlDocumentMeta(doc);
  const resolved = resolveCarlDocumentPath(meta, uploadsRoot);
  const storagePath = verifiedCarlStoragePath(
    meta,
    uploadsRoot,
    resolved,
    customerName,
  );
  const full = storagePath ? join(uploadsRoot, storagePath) : '';
  const sizeKb =
    full && existsSync(full)
      ? Math.max(1, Math.round(statSync(full).size / 1024))
      : doc.sizeKb;
  return {
    ...meta,
    name: carlDocumentLabel({ ...meta, storagePath }),
    storagePath: storagePath || undefined,
    sizeKb,
  };
}