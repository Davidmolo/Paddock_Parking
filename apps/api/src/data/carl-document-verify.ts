import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { CustomerDocument } from './seed.js';
import {
  customerNameMatchesFile,
  isKnownCarlAchClone,
} from './carl-source.js';

const PDF_SNIPPET = 50_000;

export type CarlPdfKind = 'ach' | 'lease' | 'insurance' | 'unknown';

export type CarlDocIntent = 'lease' | 'ach' | 'insurance' | 'photo_id' | 'any';

export const CARL_IMAGE_EXT = /\.(jpe?g|png|webp|gif|heic|heif)$/i;

export function carlDocumentIntent(
  doc: Pick<CustomerDocument, 'kind' | 'name'>,
): CarlDocIntent {
  const name = (doc.name || '').toLowerCase();
  if (/photo\s*id|driver\s*licen|license\s*front|dl[_\s-]?front/i.test(name)) {
    return 'photo_id';
  }
  if (doc.kind === 'lease' || /\blease\b/.test(name)) return 'lease';
  if (/ach|authorization/.test(name)) return 'ach';
  if (doc.kind === 'insurance' || /insurance|coi|certificate/.test(name)) {
    return 'insurance';
  }
  return 'any';
}

export function sniffCarlPdf(buffer: Buffer, filename: string): CarlPdfKind {
  const text = buffer.subarray(0, PDF_SNIPPET).toString('latin1');
  const achStrong =
    /authorization to debit/i.test(text) ||
    /automated clearing house/i.test(text) ||
    (/\brouting\s*(number|#)/i.test(text) && /account\s*number/i.test(text)) ||
    /voided check/i.test(text);
  if (achStrong && (/\bACH\b/.test(text) || buffer.length < 12_000)) {
    return 'ach';
  }
  if (
    /certificate of insurance|additional insured|liability|policy number|acord/i.test(
      text,
    )
  ) {
    return 'insurance';
  }
  if (
    /lease agreement|lessor|lessee|monthly rent|rental agreement|paddock parking/i.test(
      text,
    )
  ) {
    return 'lease';
  }
  const fn = filename.toLowerCase();
  if (
    /ach|authorization/.test(fn) &&
    !/\blease\b/.test(fn) &&
    !/lease_agreement/.test(fn)
  ) {
    return 'ach';
  }
  if (/\blease\b/.test(fn) && !/ach/.test(fn)) return 'lease';
  if (/insurance|coi|certificate/.test(fn)) return 'insurance';
  return 'unknown';
}

export function carlFilenameHints(filename: string) {
  const fn = (filename || '').toLowerCase();
  return {
    photo: /photo\s*id|driver|licen|dl[_\s-]?front|\.heic$|\.heif$/.test(fn),
    lease: /\blease\b/.test(fn) && !/photo\s*id/.test(fn),
    ach: /ach|authorization/.test(fn),
    insurance: /insurance|coi|certificate/.test(fn),
    image: CARL_IMAGE_EXT.test(fn),
  };
}

export function carlContentFitsIntent(
  sniffed: CarlPdfKind,
  intent: CarlDocIntent,
  label: string,
  filename: string,
): boolean {
  const hints = carlFilenameHints(filename);
  const name = (label || '').toLowerCase();

  if (intent === 'photo_id') {
    if (hints.image) return true;
    if (sniffed === 'ach' || sniffed === 'insurance' || sniffed === 'lease') {
      return false;
    }
    return (
      hints.photo ||
      /photo\s*id|driver|licen|dl[_\s-]?front/i.test(name)
    );
  }
  if (intent === 'any') {
    return sniffed !== 'ach' || /ach|authorization/i.test(name);
  }
  if (intent === 'ach') return sniffed === 'ach';
  if (intent === 'insurance') {
    return (
      sniffed === 'insurance' ||
      (sniffed === 'unknown' &&
        (hints.insurance || /insurance|coi|certificate/.test(name)))
    );
  }
  if (intent === 'lease') {
    if (sniffed === 'ach' || sniffed === 'insurance') return false;
    if (hints.photo) return false;
    if (!hints.image && !filename.toLowerCase().endsWith('.pdf')) return false;
    if (sniffed === 'lease') return hints.lease || /\blease\b/.test(name);
    return sniffed === 'unknown' && hints.lease;
  }
  return true;
}

function sha256(buf: Buffer) {
  return createHash('sha256').update(buf).digest('hex');
}

function readFileHit(fullPath: string) {
  if (!existsSync(fullPath)) return undefined;
  if (!statSync(fullPath).isFile()) return undefined;
  const buf = readFileSync(fullPath);
  if (buf.length < 8) return undefined;
  const file = basename(fullPath);
  if (CARL_IMAGE_EXT.test(file)) {
    return { buf, sniffed: 'unknown' as CarlPdfKind, image: true, file };
  }
  if (!file.toLowerCase().endsWith('.pdf')) {
    return undefined;
  }
  return {
    buf,
    sniffed: sniffCarlPdf(buf, file),
    image: false,
    digest: sha256(buf),
    file,
  };
}

function collectAchDigests(uploadsRoot: string, carlId: string) {
  const set = new Set<string>();
  const dir = join(uploadsRoot, 'carl', carlId);
  if (!existsSync(dir)) return set;
  for (const file of readdirSync(dir)) {
    if (file.startsWith('.') || !/\.pdf$/i.test(file)) continue;
    const hit = readFileHit(join(dir, file));
    if (hit?.digest && hit.sniffed === 'ach') set.add(hit.digest);
  }
  return set;
}

export function carlTenantIdFromDoc(
  doc: Pick<CustomerDocument, 'id'>,
): string | undefined {
  return doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
}

/** Reject paths that belong to another Carl tenant folder. */
export function carlPathWithinTenant(
  doc: Pick<CustomerDocument, 'id'>,
  rel: string,
): boolean {
  const carlId = carlTenantIdFromDoc(doc);
  if (!carlId) return true;
  const norm = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!norm.startsWith('carl/')) return true;
  const tail = norm.slice('carl/'.length);
  return (
    tail.startsWith(`${carlId}/`) ||
    tail.startsWith(`${carlId}-`) ||
    tail.startsWith(`${carlId}_`)
  );
}

export function carlPathFitsDocument(
  doc: Pick<
    CustomerDocument,
    'id' | 'name' | 'kind' | 'storagePath' | 'sourceFileName'
  >,
  uploadsRoot: string,
  rel: string,
): boolean {
  if (!rel.trim() || !carlPathWithinTenant(doc, rel)) return false;
  const hit = readFileHit(join(uploadsRoot, rel));
  if (!hit) return false;
  const carlId = carlTenantIdFromDoc(doc);
  const achHashes = carlId ? collectAchDigests(uploadsRoot, carlId) : new Set<string>();
  return fileFits(hit, carlDocumentIntent(doc), doc.name, achHashes);
}

function listCandidateFiles(
  uploadsRoot: string,
  carlId: string,
  skipRel: string | undefined,
  intent: CarlDocIntent,
  skipRels?: Set<string>,
): string[] {
  const out: string[] = [];
  const tenantDir = join(uploadsRoot, 'carl', carlId);
  if (existsSync(tenantDir)) {
    for (const file of readdirSync(tenantDir)) {
      if (file.startsWith('.')) continue;
      const rel = `carl/${carlId}/${file}`;
      if (rel === skipRel?.trim()) continue;
      if (skipRels?.has(rel)) continue;
      const hints = carlFilenameHints(file);
      if (intent === 'lease' && (hints.photo || hints.ach)) continue;
      if (intent === 'lease' && !hints.lease && !hints.image) continue;
      if (intent === 'photo_id' && hints.lease && !hints.photo) continue;
      if (intent === 'ach' && hints.lease && !hints.ach) continue;
      out.push(rel);
    }
  }
  if (intent === 'ach') {
    const achDir = join(uploadsRoot, 'carl', 'ach');
    if (existsSync(achDir)) {
      for (const file of readdirSync(achDir)) {
        if (file.startsWith('.')) continue;
        const rel = `carl/ach/${file}`;
        if (rel !== skipRel?.trim() && !skipRels?.has(rel)) out.push(rel);
      }
    }
  }
  return out;
}

function fileFits(
  hit: NonNullable<ReturnType<typeof readFileHit>>,
  intent: CarlDocIntent,
  label: string,
  achHashes: Set<string>,
): boolean {
  const filename = hit.file;
  if (hit.image) {
    return intent === 'photo_id';
  }
  if (intent === 'lease' && hit.digest && achHashes.has(hit.digest)) {
    return false;
  }
  return carlContentFitsIntent(hit.sniffed, intent, label, filename);
}

export function findCarlAlternatePath(
  doc: Pick<
    CustomerDocument,
    'id' | 'name' | 'kind' | 'storagePath' | 'sourceFileName'
  >,
  uploadsRoot: string,
  intent: CarlDocIntent,
  skipRels?: Set<string>,
): string | undefined {
  const carlId = doc.id.match(/^carl-(?:doc|ins)-(\d+)-/)?.[1];
  if (!carlId) return undefined;

  const src = doc.sourceFileName?.trim();
  if (src) {
    const hints = carlFilenameHints(src);
    const srcOk =
      intent === 'photo_id'
        ? hints.photo || hints.image
        : intent === 'lease'
          ? hints.lease
          : intent === 'ach'
            ? hints.ach
            : intent === 'insurance'
              ? hints.insurance
              : true;
    if (srcOk) {
      const paired = `carl/${carlId}/${src}`;
      if (!skipRels?.has(paired)) {
        const hit = readFileHit(join(uploadsRoot, paired));
        const achHashes = collectAchDigests(uploadsRoot, carlId);
        if (hit && fileFits(hit, intent, doc.name, achHashes)) return paired;
      }
    }
  }

  const achHashes = collectAchDigests(uploadsRoot, carlId);
  const scored: { rel: string; size: number; rank: number }[] = [];
  for (const rel of listCandidateFiles(
    uploadsRoot,
    carlId,
    doc.storagePath,
    intent,
    skipRels,
  )) {
    const hit = readFileHit(join(uploadsRoot, rel));
    if (!hit || !fileFits(hit, intent, doc.name, achHashes)) continue;
    const hints = carlFilenameHints(hit.file);
    let rank = 0;
    if (intent === 'photo_id' && hit.image) rank += 3;
    if (intent === 'lease' && hints.lease) rank += 2;
    if (intent === 'photo_id' && hints.photo) rank += 1;
    scored.push({ rel, size: hit.buf.length, rank });
  }
  if (!scored.length) return undefined;
  scored.sort((a, b) => b.rank - a.rank || b.size - a.size);
  return scored[0].rel;
}

function trustedCarlPairing(
  doc: Pick<CustomerDocument, 'name' | 'kind' | 'sourceFileName'>,
  filePath: string,
  customerName: string,
  size: number,
): boolean {
  if (isKnownCarlAchClone(size)) return false;
  const base = basename(filePath);
  const src = (doc.sourceFileName || '').trim();
  if (!src || (src !== base && src !== decodeURIComponent(base))) return false;
  const intent = carlDocumentIntent(doc);
  const hints = carlFilenameHints(base);
  if (intent === 'lease') {
    return (
      hints.lease ||
      (customerNameMatchesFile(customerName, base) &&
        /lease_agreement|lease/i.test(base))
    );
  }
  if (intent === 'photo_id') return hints.photo || hints.image;
  if (intent === 'insurance') return hints.insurance;
  if (intent === 'ach') return hints.ach;
  return true;
}

export function verifiedCarlStoragePath(
  doc: Pick<
    CustomerDocument,
    'id' | 'name' | 'kind' | 'storagePath' | 'sourceFileName'
  >,
  uploadsRoot: string,
  resolvedPath: string,
  customerName = '',
  skipRels?: Set<string>,
): string {
  const intent = carlDocumentIntent(doc);
  const stored = resolvedPath.trim();
  if (!stored || !carlPathWithinTenant(doc, stored)) return '';

  const primary = readFileHit(join(uploadsRoot, stored));
  if (!primary) return '';

  const carlId = carlTenantIdFromDoc(doc);
  const achHashes = carlId ? collectAchDigests(uploadsRoot, carlId) : new Set<string>();

  if (!skipRels?.has(stored) && fileFits(primary, intent, doc.name, achHashes)) {
    return stored;
  }

  if (
    !skipRels?.has(stored) &&
    customerName &&
    trustedCarlPairing(doc, stored, customerName, primary.buf.length) &&
    !achHashes.has(primary.digest || '')
  ) {
    return stored;
  }

  const alt = findCarlAlternatePath(doc, uploadsRoot, intent, skipRels);
  if (alt) {
    const hit = readFileHit(join(uploadsRoot, alt));
    if (hit && fileFits(hit, intent, doc.name, achHashes)) return alt;
  }

  return '';
}