/**
 * Upload Carl + customer document files to S3 (same keys as storagePath under uploads/).
 * Requires apps/api/.env: S3_DOCUMENTS_BUCKET, AWS_REGION, AWS credentials.
 *
 *   pnpm --filter @paddockparking/api run docs:sync-s3
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { loadApiEnv } from "./lib/load-api-env.mjs";
import { uploadsRoot } from "./lib/uploads-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
loadApiEnv(root);

const bucket = process.env.S3_DOCUMENTS_BUCKET?.trim();
if (!bucket) {
  console.error("Set S3_DOCUMENTS_BUCKET in apps/api/.env");
  process.exit(1);
}

const prefix = (process.env.S3_DOCUMENTS_PREFIX || "")
  .trim()
  .replace(/^\/+|\/+$/g, "");
const region = process.env.AWS_REGION?.trim() || "us-east-2";
const client = new S3Client({ region });
const uploads = uploadsRoot(root);
const force = process.argv.includes("--force");

function objectKey(rel) {
  const norm = rel.replace(/\\/g, "/");
  return prefix ? `${prefix}/${norm}` : norm;
}

function mime(path) {
  const lower = path.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (/\.jpe?g$/.test(lower)) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return "application/octet-stream";
}

function* filesUnder(dir, base = dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    if (name.name.startsWith(".")) continue;
    const full = join(dir, name.name);
    if (name.isDirectory()) yield* filesUnder(full, base);
    else yield relative(base, full);
  }
}

async function exists(key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function upload(rel) {
  const key = objectKey(rel);
  if (!force && (await exists(key))) return "skip";
  const full = join(uploads, rel);
  const body = readFileSync(full);
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentLength: body.length,
      ContentType: mime(rel),
    }),
  );
  return "ok";
}

let ok = 0;
let skip = 0;
let fail = 0;

for (const rel of filesUnder(uploads)) {
  const norm = rel.replace(/\\/g, "/");
  try {
    const stat = statSync(join(uploads, rel));
    if (!stat.isFile()) continue;
    const result = await upload(norm);
    if (result === "skip") skip++;
    else ok++;
    if ((ok + skip) % 50 === 0) {
      console.log({ uploaded: ok, skipped: skip, last: norm });
    }
  } catch (err) {
    fail++;
    console.error(norm, err?.message || err);
  }
}

console.log({ uploaded: ok, skipped: skip, failed: fail, bucket, prefix: prefix || "(root)" });
process.exit(fail ? 1 : 0);