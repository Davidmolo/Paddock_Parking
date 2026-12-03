import type { Customer } from './seed.js';
import { presentCarlDocument } from './carl-present-document.js';

/** Only these relative paths under uploads/ may be served from /uploads/carl/… */
export function buildCarlUploadAllowlist(
  customers: Customer[],
  uploadsRoot: string,
): Set<string> {
  const allow = new Set<string>();
  for (const customer of customers) {
    for (const doc of customer.documents) {
      const stored = doc.storagePath?.trim().replace(/\\/g, '/');
      if (stored?.startsWith('carl/')) allow.add(stored);
      const path = presentCarlDocument(doc, uploadsRoot, customer.name)
        .storagePath?.trim();
      if (path) allow.add(path.replace(/\\/g, '/'));
    }
  }
  return allow;
}