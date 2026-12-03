import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import {
  openLocalReadStream,
  pipeRemoteDocument,
} from '../storage/document-store.js';
import { s3DocumentsEnabled } from '../storage/s3-config.js';
import { mimeFromPath } from '../storage/mime-from-path.js';

/** After express.static, stream from S3 when the file is not on local disk. */
export function registerUploadsS3Fallback(app: NestExpressApplication) {
  if (!s3DocumentsEnabled()) return;

  const fallback = (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const raw = req.path || '';
    if (!raw.startsWith('/uploads/')) return next();
    if (res.headersSent) return next();

    let rel = raw.slice('/uploads/'.length);
    try {
      rel = decodeURIComponent(rel);
    } catch {
      /* keep encoded */
    }
    rel = rel.replace(/\\/g, '/');
    if (!rel || rel.includes('..')) return next();

    const stream = openLocalReadStream(rel);
    if (stream) {
      res.type(mimeFromPath(rel));
      stream.pipe(res);
      return;
    }

    void pipeRemoteDocument(rel, res)
      .then((ok) => {
        if (!ok && !res.headersSent) next();
      })
      .catch(() => {
        if (!res.headersSent) next();
      });
  };

  app.use(fallback);
}