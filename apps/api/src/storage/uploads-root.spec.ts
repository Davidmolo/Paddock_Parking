import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('uploadsRoot', () => {
  const prev = process.env.UPLOADS_DIR;
  let temp: string | undefined;

  afterEach(() => {
    vi.resetModules();
    if (prev === undefined) delete process.env.UPLOADS_DIR;
    else process.env.UPLOADS_DIR = prev;
    if (temp) rmSync(temp, { recursive: true, force: true });
    temp = undefined;
  });

  it('uses UPLOADS_DIR when set', async () => {
    temp = mkdtempSync(join(tmpdir(), 'pms-uploads-'));
    process.env.UPLOADS_DIR = temp;
    const { uploadsRoot } = await import('./uploads-root.js');
    expect(uploadsRoot()).toBe(temp);
  });

  it('falls back to cwd/uploads', async () => {
    delete process.env.UPLOADS_DIR;
    const { uploadsRoot } = await import('./uploads-root.js');
    expect(uploadsRoot()).toMatch(/uploads$/);
  });
});