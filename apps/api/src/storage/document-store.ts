import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import {
  createReadStream,
  existsSync,
  mkdirSync,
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

export async function getDocumentBytes(
  relativePath: string,
): Promise<Buffer | null> {
  const rel = relativePath.replace(/\\/g, '/');
  const localFull = localDocumentPath(rel);
  if (existsSync(localFull)) return readFileSync(localFull);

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