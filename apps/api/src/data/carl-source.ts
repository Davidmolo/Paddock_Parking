import { basename } from 'node:path';
import type { CustomerDocument } from './seed.js';
import {
  carlDocumentIntent,
  carlFilenameHints,
} from './carl-document-verify.js';

export function carlFileKeyFromHref(href?: string): string {
  const raw = (href || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw)
      .pathname.replace(/^\//, '')
      .replace(/^paddock-parking-files\//, '');
  } catch {
    const match = raw.match(
      /(?:customer_documents|form_submission_uploads)\/[^\s?#]+/i,
    );
    return match ? match[0] : '';
  }
}

export function carlSourceFileName(
  href?: string,
  fallback?: string,
): string {
  const key = carlFileKeyFromHref(href);
  if (key) return basename(key);
  return (fallback || '').trim();
}

const STOP = new Set(['llc', 'inc', 'corp', 'ltd', 'the', 'and']);

export function customerNameMatchesFile(
  customerName: string,
  filename: string,
): boolean {
  const fn = filename.toLowerCase();
  const tokens = customerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 3 && !STOP.has(t));
  return tokens.some((t) => fn.includes(t));
}

/** Tiny Carl ACH form downloads — never treat as a lease. */
export function isKnownCarlAchClone(size: number): boolean {
  return size > 0 && size < 12_000;
}

function carlIdFromDocId(id: string) {
  return id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
}

/** Fill source filename / Carl key from whatever we already have (runtime + imports). */
export function enrichCarlDocumentMeta(
  doc: CustomerDocument,
): CustomerDocument {
  let carlFileKey = doc.carlFileKey?.trim() ?? '';
  if (carlFileKey.startsWith('paddock-parking-files/')) {
    carlFileKey = carlFileKey.replace(/^paddock-parking-files\//, '');
  }
  let sourceFileName = doc.sourceFileName?.trim() ?? '';
  if (!sourceFileName && carlFileKey) {
    sourceFileName = basename(carlFileKey);
  }
  if (!sourceFileName && doc.storagePath?.trim()) {
    sourceFileName = basename(doc.storagePath);
  }
  const intent = carlDocumentIntent(doc);
  if (
    intent === 'photo_id' &&
    sourceFileName &&
    carlFilenameHints(sourceFileName).lease &&
    !carlFilenameHints(sourceFileName).photo
  ) {
    if (doc.storagePath?.trim()) {
      sourceFileName = basename(doc.storagePath);
    } else {
      sourceFileName = '';
    }
  }
  const carlId = carlIdFromDocId(doc.id);
  if (
    !carlFileKey &&
    carlId &&
    sourceFileName &&
    /\.pdf$/i.test(sourceFileName)
  ) {
    carlFileKey = `customer_documents/${carlId}/${sourceFileName}`;
  }
  return {
    ...doc,
    sourceFileName: sourceFileName || undefined,
    carlFileKey: carlFileKey || undefined,
  };
}