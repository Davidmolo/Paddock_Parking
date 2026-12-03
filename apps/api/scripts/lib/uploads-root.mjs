import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadApiEnv } from "./load-api-env.mjs";

export function uploadsRoot(apiRoot) {
  loadApiEnv(apiRoot);
  const configured = process.env.UPLOADS_DIR?.trim();
  const dir = configured ? resolve(configured) : join(apiRoot, "uploads");
  mkdirSync(dir, { recursive: true });
  return dir;
}