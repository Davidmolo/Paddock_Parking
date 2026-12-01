import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { CustomerDocument } from './seed.js';

function decodeFile(name: string) {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function isPhotoIdHint(text: string) {
  return /photo\s*id|dl[_\s-]?front|driver.?licen|license\s*front/i.test(text);
}

/** Prefer real filename when Carl labeled a scan as "2 Photo ID.pdf". */
export function carlDocumentLabel(
  doc: Pick<CustomerDocument, 'name' | 'storagePath'>,
): string {
  const file = doc.storagePath ? decodeFile(basename(doc.storagePath)) : '';
  const label = (doc.name || '').trim();

  if (file && (isPhotoIdHint(file) || isPhotoIdHint(label))) {
    return file;
  }
  if (/^\d+\s+photo\s*id\.pdf$/i.test(label) && file && !/\.pdf$/i.test(file)) {
    return file;
  }
  if (label && label !== '(anonymous)') return label;
  return file || label || 'Document';
}

function pickByHint(files: string[], doc: Pick<CustomerDocument, 'name' | 'storagePath'>) {
  const hint = `${doc.name} ${doc.storagePath}`;
  if (isPhotoIdHint(hint)) {
    const photo = files.find((f) => isPhotoIdHint(f));
    if (photo) return photo;
  }
  const want = doc.storagePath ? basename(doc.storagePath) : '';
  if (want) {
    const exact = files.find((f) => f === want || decodeFile(f) === want);
    if (exact) return exact;
  }
  return undefined;
}

/** Map old import paths (carl/4465-0.pdf) to on-disk files (carl/4465/DL_front.jpg). */
export function resolveCarlDocumentPath(
  doc: Pick<CustomerDocument, 'id' | 'name' | 'storagePath'>,
  uploadsRoot: string,
): string {
  const stored = doc.storagePath?.trim() ?? '';
  const carlIdFromDoc = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];

  if (stored && existsSync(join(uploadsRoot, stored))) {
    if (
      carlIdFromDoc &&
      isPhotoIdHint(`${doc.name} ${stored}`) &&
      /\.pdf$/i.test(stored)
    ) {
      const folder = join(uploadsRoot, 'carl', carlIdFromDoc);
      if (existsSync(folder)) {
        const image = readdirSync(folder).find(
          (f) =>
            isPhotoIdHint(f) && /\.(jpe?g|png|webp|gif)$/i.test(f),
        );
        if (image) return `carl/${carlIdFromDoc}/${image}`;
      }
    }
    return stored;
  }

  const carlId = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  if (!carlId) return stored;

  const folder = join(uploadsRoot, 'carl', carlId);
  if (existsSync(folder)) {
    const files = readdirSync(folder);
    const hit = pickByHint(files, doc);
    if (hit) return `carl/${carlId}/${hit}`;
  }

  const flat = join(uploadsRoot, 'carl');
  if (existsSync(flat)) {
    const files = readdirSync(flat);
    const loose = files.find(
      (f) =>
        f.startsWith(`${carlId}-`) ||
        f.startsWith(`${carlId}_`) ||
        f === `${carlId}.pdf`,
    );
    if (loose && existsSync(join(flat, loose))) return `carl/${loose}`;
  }

  return stored;
}