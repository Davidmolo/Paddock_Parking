import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "carl-export");
const logs = "C:/Users/123/.cursor/browser-logs";
const docs = JSON.parse(
  readFileSync(join(logs, "cdp-response-Runtime.evaluate-2026-11-30T14-59-44-694Z.json"), "utf8"),
).result.value;

function safe(name) {
  return String(name || "file").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "file";
}

const missing = [];
for (const person of docs) {
  const dir = join(root, "files", String(person.id));
  const names = existsSync(dir) ? readdirSync(dir) : [];
  (person.docs || []).forEach((doc, index) => {
    const filename = `${index + 1} ${safe(doc.name)}.pdf`;
    if (!names.includes(filename)) missing.push({ id: person.id, name: doc.name, href: doc.href, dest: join(dir, filename) });
  });
}

const reasons = {};
let recovered = 0;
for (const item of missing) {
  if (!item.href) {
    reasons["no link"] = (reasons["no link"] || 0) + 1;
    continue;
  }
  const res = await fetch(item.href);
  const buf = Buffer.from(await res.arrayBuffer());
  const kind = `${res.status} ${res.headers.get("content-type") || ""}`.trim();
  if (res.ok && buf.length > 32) {
    mkdirSync(dirname(item.dest), { recursive: true });
    writeFileSync(item.dest, buf);
    recovered += 1;
  } else {
    reasons[kind + " " + buf.length] = (reasons[kind + " " + buf.length] || 0) + 1;
  }
}

function clean(value) {
  return String(value)
    .replace(/ \|\| https:\/\/www\.paddockparking\.com\/admin\/[^,]*/g, "")
    .replace(/ \|\| https:\/\/storage\.googleapis\.com\/[^,]*/g, "");
}

let stripped = 0;
for (const name of readdirSync(root)) {
  if (!name.endsWith(".csv")) continue;
  const file = join(root, name);
  const before = readFileSync(file, "utf8");
  const after = before.replace(/ \|\| https:\/\/www\.paddockparking\.com\/admin\/[^,\r\n"]*/g, "");
  if (after !== before) {
    stripped += 1;
    writeFileSync(file, after);
  }
}

console.log(JSON.stringify({ missing: missing.length, recovered, reasons, csvCleaned: stripped }));
