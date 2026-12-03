import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { CustomerDocument } from './seed.js';
import { carlDocumentLabel, resolveCarlDocumentPath } from './carl-document-display.js';
import { enrichCarlDocumentMeta } from './carl-source.js';
import { verifiedCarlStoragePath } from './carl-document-verify.js';
import {
  ensureLocalDocument,
  hydrateCarlTenantFromS3,
} from '../storage/document-store.js';

async function hydrateCarlDocFiles(
  doc: CustomerDocument,
  uploadsRoot: string,
): Promise<void> {
  const carlId = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  if (carlId) await hydrateCarlTenantFromS3(carlId);
  const stored = doc.storagePath?.trim();
  if (stored) await ensureLocalDocument(stored);
  const meta = enrichCarlDocumentMeta(doc);
  const resolved = resolveCarlDocumentPath(meta, uploadsRoot);
  if (resolved && resolved !== stored) await ensureLocalDocument(resolved);
}

export async function presentCarlDocumentAsync(
  doc: CustomerDocument,
  uploadsRoot: string,
  customerName = '',
): Promise<CustomerDocument> {
  await hydrateCarlDocFiles(doc, uploadsRoot);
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

/** Sync path for scripts and allowlist — assumes files are already on disk. */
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