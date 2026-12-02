import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { CustomerDocument } from './seed.js';
import {
  carlDocumentIntent,
  carlFilenameHints,
} from './carl-document-verify.js';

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

function looseFileMatchesDoc(
  filename: string,
  doc: Pick<CustomerDocument, 'kind' | 'name'>,
) {
  const intent = carlDocumentIntent(doc);
  const hints = carlFilenameHints(filename);
  if (intent === 'photo_id') return hints.photo || hints.image;
  if (intent === 'lease') return hints.lease;
  if (intent === 'ach') return hints.ach;
  if (intent === 'insurance') return hints.insurance;
  return true;
}

function pickTenantFile(
  files: string[],
  doc: Pick<CustomerDocument, 'id' | 'name' | 'kind' | 'storagePath'>,
) {
  const intent = carlDocumentIntent(doc);
  const want = doc.storagePath ? basename(doc.storagePath) : '';
  if (want) {
    const exact = files.find((f) => f === want || decodeFile(f) === want);
    if (exact) return exact;
  }

  if (intent === 'photo_id') {
    return (
      files.find((f) => carlFilenameHints(f).image) ||
      files.find((f) => isPhotoIdHint(f))
    );
  }
  if (intent === 'lease') {
    return files.find(
      (f) =>
        carlFilenameHints(f).lease &&
        /\.pdf$/i.test(f) &&
        !isPhotoIdHint(f),
    );
  }
  if (intent === 'ach') {
    return files.find((f) => carlFilenameHints(f).ach);
  }
  if (intent === 'insurance') {
    return files.find((f) => carlFilenameHints(f).insurance);
  }

  const hint = `${doc.name} ${doc.storagePath}`;
  if (isPhotoIdHint(hint)) {
    return files.find((f) => isPhotoIdHint(f));
  }
  return undefined;
}

/** Map stored paths and Carl folder files to on-disk filenames. */
export function resolveCarlDocumentPath(
  doc: Pick<
    CustomerDocument,
    'id' | 'name' | 'kind' | 'storagePath' | 'sourceFileName'
  >,
  uploadsRoot: string,
): string {
  const stored = doc.storagePath?.trim() ?? '';
  const carlId = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  const intent = carlDocumentIntent(doc);

  if (stored && existsSync(join(uploadsRoot, stored))) {
    if (
      intent === 'photo_id' &&
      !carlFilenameHints(basename(stored)).image &&
      !isPhotoIdHint(basename(stored)) &&
      carlId
    ) {
      const folder = join(uploadsRoot, 'carl', carlId);
      if (existsSync(folder)) {
        const image = readdirSync(folder).find(
          (f) =>
            !f.startsWith('.') &&
            (carlFilenameHints(f).image || isPhotoIdHint(f)),
        );
        if (image) return `carl/${carlId}/${image}`;
      }
    }
    if (intent === 'photo_id' && /\.pdf$/i.test(stored) && carlId) {
      const folder = join(uploadsRoot, 'carl', carlId);
      if (existsSync(folder)) {
        const image = readdirSync(folder).find(
          (f) =>
            !f.startsWith('.') &&
            (carlFilenameHints(f).image || isPhotoIdHint(f)),
        );
        if (image) return `carl/${carlId}/${image}`;
      }
    }
    return stored;
  }

  if (carlId && doc.sourceFileName?.trim()) {
    const srcName = doc.sourceFileName.trim();
    if (looseFileMatchesDoc(srcName, doc)) {
      const paired = `carl/${carlId}/${srcName}`;
      if (existsSync(join(uploadsRoot, paired))) return paired;
    }
  }

  if (!carlId) return stored;

  const folder = join(uploadsRoot, 'carl', carlId);
  if (existsSync(folder)) {
    const hit = pickTenantFile(readdirSync(folder), doc);
    if (hit) return `carl/${carlId}/${hit}`;
  }

  const flat = join(uploadsRoot, 'carl');
  if (existsSync(flat)) {
    const loose = readdirSync(flat).find(
      (f) =>
        (f.startsWith(`${carlId}-`) || f.startsWith(`${carlId}_`)) &&
        looseFileMatchesDoc(f, doc),
    );
    if (loose && existsSync(join(flat, loose))) return `carl/${loose}`;
  }

  return stored;
}