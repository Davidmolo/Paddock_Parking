import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "carl-export");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value !== ""));
}

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

let saved = 0;
let missing = 0;
for (const name of ["insurance.csv", "ach-authorizations.csv"]) {
  const rows = parseCsv(readFileSync(join(root, name), "utf8"));
  for (let r = 1; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const match = rows[r][c].match(/ \|\| (https:\/\/storage\.googleapis\.com\/\S+)/);
      if (!match) continue;
      const label = rows[r][c].slice(0, match.index);
      const destName = `${rows[r][0].slice(0, 8)}-${c}.pdf`;
      const relative = `files/signed/${destName}`;
      const res = await fetch(match[1]);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!res.ok || buf.length < 32) {
        missing += 1;
        rows[r][c] = label;
        continue;
      }
      mkdirSync(join(root, "files", "signed"), { recursive: true });
      writeFileSync(join(root, relative), buf);
      rows[r][c] = `${label} | ${relative}`;
      saved += 1;
    }
  }
  writeFileSync(join(root, name), rows.map((row) => row.map(csvEscape).join(",")).join("\r\n"));
}

console.log(JSON.stringify({ saved, missing }));
