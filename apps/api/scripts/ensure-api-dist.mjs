import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const main = resolve(process.cwd(), "dist", "main.js");
if (existsSync(main)) process.exit(0);

console.log("No dist/main.js — running nest build…");
const r = spawnSync("pnpm", ["run", "build"], {
  stdio: "inherit",
  shell: true,
  cwd: process.cwd(),
});
process.exit(r.status === null ? 1 : r.status);