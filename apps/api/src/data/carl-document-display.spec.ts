import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { presentCarlDocument } from './carl-present-document.js';
import { resolveCarlDocumentPath } from './carl-document-display.js';
import type { CustomerDocument } from './seed.js';

const root = join(process.cwd(), '.carl-doc-test');
const uploads = join(root, 'uploads');

function touch(rel: string, body = 'x') {
  const full = join(uploads, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

describe('resolveCarlDocumentPath', () => {
  beforeEach(() => {
    mkdirSync(join(uploads, 'carl', '4465'), { recursive: true });
    touch('carl/4465/DL_front.jpg', 'fake-jpeg-bytes-for-test'.repeat(3));
    touch(
      'carl/4465/lease_agreement_20261122.pdf',
      '%PDF lease agreement paddock parking lessee',
    );
  });

  afterEach(() => {
    try {
      rmSync(root, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  });

  it('does not bind Photo ID to a lease sourceFileName', () => {
    const doc: CustomerDocument = {
      id: 'carl-doc-4465-1',
      name: '2 Photo ID.pdf',
      kind: 'other',
      uploadedAt: '2026-11-22',
      storagePath: 'carl/4465/DL_front.jpg',
      sourceFileName: 'lease_agreement_20261122.pdf',
    };
    expect(resolveCarlDocumentPath(doc, uploads)).toBe('carl/4465/DL_front.jpg');
    const presented = presentCarlDocument(doc, uploads, 'Pulsar Logistics LLC');
    expect(presented.storagePath).toBe('carl/4465/DL_front.jpg');
    expect(presented.name).toBe('DL_front.jpg');
  });

  it('keeps lease on the lease row, not the photo file', () => {
    const lease: CustomerDocument = {
      id: 'carl-doc-4465-2',
      name: 'Lease Agreement',
      kind: 'lease',
      uploadedAt: '2026-11-22',
      storagePath: 'carl/4465/lease_agreement_20261122.pdf',
    };
    expect(resolveCarlDocumentPath(lease, uploads)).toBe(
      'carl/4465/lease_agreement_20261122.pdf',
    );
    const presented = presentCarlDocument(lease, uploads, 'Pulsar Logistics LLC');
    expect(presented.storagePath).toBe('carl/4465/lease_agreement_20261122.pdf');
  });
});