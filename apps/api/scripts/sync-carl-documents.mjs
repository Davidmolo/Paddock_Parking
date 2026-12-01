/**
 * One command: Carl sources from scrape logs, repair paths, audit summary.
 * Stop the API first.
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scripts = join(dirname(fileURLToPath(import.meta.url)));
const run = (name) => {
  const path = join(scripts, name);
  const hit = spawnSync(process.execPath, [path], {
    stdio: "inherit",
    env: process.env,
  });
  if (hit.status !== 0) process.exit(hit.status ?? 1);
};

run("backfill-carl-doc-sources.mjs");
run("repair-carl-document-paths.mjs");
run("audit-carl-documents.mjs");