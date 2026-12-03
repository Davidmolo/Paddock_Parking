import {
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { mimeFromPath } from './mime-from-path.js';
import {
  s3Bucket,
  s3Client,
  s3DocumentsEnabled,
  s3ObjectKey,
} from './s3-config.js';
import { uploadsRoot } from './uploads-root.js';

export function localDocumentPath(relativePath: string): string {
  return join(uploadsRoot(), relativePath.replace(/\\/g, '/'));
}

export function hasLocalDocument(relativePath: string): boolean {
  return existsSync(localDocumentPath(relativePath));
}

export async function hasRemoteDocument(
  relativePath: string,
): Promise<boolean> {
  if (!s3DocumentsEnabled()) return false;
  try {
    await s3Client().send(
      new HeadObjectCommand({
        Bucket: s3Bucket(),
        Key: s3ObjectKey(relativePath),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export async function putDocument(
  relativePath: string,
  body: Buffer,
): Promise<void> {
  const rel = relativePath.replace(/\\/g, '/');
  const localFull = localDocumentPath(rel);
  mkdirSync(dirname(localFull), { recursive: true });
  writeFileSync(localFull, body);

  if (!s3DocumentsEnabled()) return;
  await s3Client().send(
    new PutObjectCommand({
      Bucket: s3Bucket(),
      Key: s3ObjectKey(rel),
      Body: body,
      ContentType: mimeFromPath(rel),
    }),
  );
}

async function fetchRemoteBytes(rel: string): Promise<Buffer | null> {
  if (!s3DocumentsEnabled()) return null;
  const res = await s3Client().send(
    new GetObjectCommand({
      Bucket: s3Bucket(),
      Key: s3ObjectKey(rel),
    }),
  );
  const bytes = await res.Body?.transformToByteArray();
  return bytes?.length ? Buffer.from(bytes) : null;
}

/** Download from S3 into UPLOADS_DIR when missing locally (Carl verify + photo ID pairing). */
export async function ensureLocalDocument(
  relativePath: string,
): Promise<boolean> {
  const rel = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!rel || rel.includes('..')) return false;
  const localFull = localDocumentPath(rel);
  if (existsSync(localFull)) return true;

  const bytes = await fetchRemoteBytes(rel);
  if (!bytes || bytes.length < 1) return false;
  mkdirSync(dirname(localFull), { recursive: true });
  writeFileSync(localFull, bytes);
  return true;
}

function s3KeyToRelative(key: string): string {
  const p = process.env.S3_DOCUMENTS_PREFIX?.trim().replace(/^\/+|\/+$/g, '');
  if (p && key.startsWith(`${p}/`)) return key.slice(p.length + 1);
  return key;
}

/** Pull all objects under carl/{tenantId}/ from S3 so resolve/verify can list the folder. */
export async function hydrateCarlTenantFromS3(carlId: string): Promise<void> {
  if (!s3DocumentsEnabled() || !carlId) return;
  const tenantDir = localDocumentPath(`carl/${carlId}`);
  if (existsSync(tenantDir)) {
    try {
      if (readdirSync(tenantDir).some((f) => !f.startsWith('.'))) return;
    } catch {
      /* refill */
    }
  }
  const prefix = s3ObjectKey(`carl/${carlId}/`);
  let token: string | undefined;
  do {
    const page = await s3Client().send(
      new ListObjectsV2Command({
        Bucket: s3Bucket(),
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    for (const item of page.Contents ?? []) {
      const key = item.Key;
      if (!key || key.endsWith('/')) continue;
      const rel = s3KeyToRelative(key);
      if (!rel) continue;
      await ensureLocalDocument(rel);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}

export async function getDocumentBytes(
  relativePath: string,
): Promise<Buffer | null> {
  const rel = relativePath.replace(/\\/g, '/');
  const localFull = localDocumentPath(rel);
  if (existsSync(localFull)) return readFileSync(localFull);
  const bytes = await fetchRemoteBytes(rel);
  if (!bytes) return null;
  mkdirSync(dirname(localFull), { recursive: true });
  writeFileSync(localFull, bytes);
  return bytes;
}

export function openLocalReadStream(relativePath: string) {
  const localFull = localDocumentPath(relativePath);
  if (!existsSync(localFull)) return null;
  return createReadStream(localFull);
}

export async function pipeRemoteDocument(
  relativePath: string,
  res: import('express').Response,
): Promise<boolean> {
  if (!s3DocumentsEnabled()) return false;
  const rel = relativePath.replace(/\\/g, '/');
  const out = await s3Client().send(
    new GetObjectCommand({
      Bucket: s3Bucket(),
      Key: s3ObjectKey(rel),
    }),
  );
  if (!out.Body) return false;
  res.type(out.ContentType || mimeFromPath(rel));
  if (out.ContentLength != null) {
    res.setHeader('Content-Length', String(out.ContentLength));
  }
  const stream = out.Body as NodeJS.ReadableStream;
  await new Promise<void>((resolve, reject) => {
    stream.on('error', reject);
    stream.on('end', resolve);
    stream.pipe(res);
  });
  return true;
}