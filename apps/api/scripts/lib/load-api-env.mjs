import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Load apps/api/.env without overriding variables already set in the shell. */
export function loadApiEnv(apiRoot) {
  const envPath = join(apiRoot, ".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}