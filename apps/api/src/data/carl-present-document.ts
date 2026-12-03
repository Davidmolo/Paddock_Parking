import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { CustomerDocument } from './seed.js';
import { carlDocumentLabel, resolveCarlDocumentPath } from './carl-document-display.js';
import { enrichCarlDocumentMeta } from './carl-source.js';
import {
  carlDocumentIntent,
  carlTenantIdFromDoc,
  verifiedCarlStoragePath,
} from './carl-document-verify.js';
import {
  ensureLocalDocument,
  hydrateCarlTenantFromS3,
} from '../storage/document-store.js';

function intentPriority(doc: CustomerDocument): number {
  const intent = carlDocumentIntent(doc);
  if (intent === 'lease') return 0;
  if (intent === 'photo_id') return 1;
  if (intent === 'insurance') return 2;
  if (intent === 'ach') return 3;
  return 4;
}

async function hydrateCarlDocFiles(
  doc: CustomerDocument,
  uploadsRoot: string,
): Promise<void> {
  const carlId = carlTenantIdFromDoc(doc);
  if (carlId) await hydrateCarlTenantFromS3(carlId);
  const stored = doc.storagePath?.trim();
  if (stored) await ensureLocalDocument(stored);
}

async function buildPresented(
  doc: CustomerDocument,
  uploadsRoot: string,
  customerName: string,
  usedPaths?: Set<string>,
): Promise<CustomerDocument> {
  await hydrateCarlDocFiles(doc, uploadsRoot);
  const meta = enrichCarlDocumentMeta(doc);
  const resolved = resolveCarlDocumentPath(meta, uploadsRoot);
  if (resolved) await ensureLocalDocument(resolved);
  const storagePath = verifiedCarlStoragePath(
    meta,
    uploadsRoot,
    resolved,
    customerName,
    usedPaths,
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

/** Present all customer docs so lease and photo ID never share the same file. */
export async function presentCarlDocumentsForCustomer(
  docs: CustomerDocument[],
  uploadsRoot: string,
  customerName: string,
): Promise<CustomerDocument[]> {
  const used = new Set<string>();
  const carlIds = new Set<string>();
  for (const doc of docs) {
    const id = carlTenantIdFromDoc(doc);
    if (id) carlIds.add(id);
  }
  await Promise.all([...carlIds].map((id) => hydrateCarlTenantFromS3(id)));

  const indexed = docs.map((doc, idx) => ({ doc, idx }));
  indexed.sort((a, b) => intentPriority(a.doc) - intentPriority(b.doc));
  const byIdx = new Map<number, CustomerDocument>();

  for (const { doc, idx } of indexed) {
    const row = await buildPresented(doc, uploadsRoot, customerName, used);
    if (row.storagePath) used.add(row.storagePath);
    byIdx.set(idx, row);
  }
  return docs.map((_, idx) => byIdx.get(idx)!);
}

export async function presentCarlDocumentAsync(
  doc: CustomerDocument,
  uploadsRoot: string,
  customerName = '',
  usedPaths?: Set<string>,
): Promise<CustomerDocument> {
  return buildPresented(doc, uploadsRoot, customerName, usedPaths);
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