import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { uploadsRoot } from '../storage/uploads-root.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import type { DataStoreService } from '../data/data-store.service.js';
import { buildCarlUploadAllowlist } from '../data/carl-upload-allowlist.js';

export function registerCarlUploadGuard(
  app: NestExpressApplication,
  store: DataStoreService,
) {
  const uploadsDir = uploadsRoot();
  const stateFile = join(process.cwd(), 'data', 'runtime-state.json');
  let allow = buildCarlUploadAllowlist(store.customers, uploadsDir);
  let lastMtime = existsSync(stateFile) ? statSync(stateFile).mtimeMs : 0;

  const regen = () => {
    allow = buildCarlUploadAllowlist(store.customers, uploadsDir);
    if (existsSync(stateFile)) lastMtime = statSync(stateFile).mtimeMs;
  };

  const guard = (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const raw = req.path || '';
    if (!raw.startsWith('/uploads/carl/')) return next();

    if (existsSync(stateFile)) {
      const mt = statSync(stateFile).mtimeMs;
      if (mt !== lastMtime) regen();
    }

    let rel = raw.slice('/uploads/'.length);
    try {
      rel = decodeURIComponent(rel);
    } catch {
      /* keep encoded */
    }
    rel = rel.replace(/\\/g, '/');

    if (allow.has(rel)) return next();
    res
      .status(404)
      .type('text/plain')
      .send('This file is not available for download.');
  };

  app.use(guard);
}