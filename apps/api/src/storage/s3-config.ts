import { S3Client } from '@aws-sdk/client-s3';

export function s3DocumentsEnabled(): boolean {
  return Boolean(process.env.S3_DOCUMENTS_BUCKET?.trim());
}

export function s3ObjectKey(relativePath: string): string {
  const prefix = process.env.S3_DOCUMENTS_PREFIX?.trim().replace(/^\/+|\/+$/g, '');
  const rel = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  return prefix ? `${prefix}/${rel}` : rel;
}

let client: S3Client | undefined;

export function s3Client(): S3Client {
  if (!client) {
    client = new S3Client({
      region: process.env.AWS_REGION?.trim() || 'us-east-2',
    });
  }
  return client;
}

export function s3Bucket(): string {
  const bucket = process.env.S3_DOCUMENTS_BUCKET?.trim();
  if (!bucket) throw new Error('S3_DOCUMENTS_BUCKET is not set');
  return bucket;
}