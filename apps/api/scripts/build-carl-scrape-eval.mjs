import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const batch = process.argv[2] || "b";
const ids = readFileSync(join(dir, `scrape-batch-${batch}.txt`), "utf8").trim();

const expr = `(async () => {
  const ids = "${ids}".split(",");
  const field = (doc, name) => {
    const el = doc.querySelector('[name="' + name + '"]');
    if (!el) return "";
    if (el.type === "checkbox") return el.checked ? "1" : "";
    return el.value || "";
  };
  function rowFor(doc, prefix, i) {
    const anchor =
      doc.querySelector('[name="' + prefix + "-" + i + '-name"]') ||
      doc.querySelector('[name="' + prefix + "-" + i + '-id"]') ||
      doc.querySelector('[name="' + prefix + "-" + i + '-document_type"]');
    return (
      anchor?.closest("tr") ||
      anchor?.closest(".form-row") ||
      anchor?.closest(".grp-row")
    );
  }
  function hrefInRow(row) {
    if (!row) return "";
    const links = [...row.querySelectorAll("a[href]")]
      .map((a) => a.href)
      .filter((h) => /storage\\.googleapis\\.com/i.test(h));
    return links[links.length - 1] || "";
  }
  async function one(id) {
    const html = await (
      await fetch("/admin/customers/customer/" + id + "/change/", {
        credentials: "same-origin",
      })
    ).text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    if (doc.querySelector("#login-form")) return { id, error: "not_logged_in" };
    const docs = [];
    const n = Number(field(doc, "documents-TOTAL_FORMS") || 0);
    for (let i = 0; i < n; i++) {
      const name = field(doc, "documents-" + i + "-name");
      if (!name) continue;
      docs.push({
        name,
        type: field(doc, "documents-" + i + "-document_type"),
        href: hrefInRow(rowFor(doc, "documents", i)),
      });
    }
  const insN = Number(field(doc, "insurance_certificates-TOTAL_FORMS") || 0);
    for (let i = 0; i < insN; i++) {
      if (
        !field(doc, "insurance_certificates-" + i + "-id") &&
        !field(doc, "insurance_certificates-" + i + "-insurance_company")
      ) {
        continue;
      }
      docs.push({
        name:
          field(doc, "insurance_certificates-" + i + "-insurance_company") ||
          "Insurance",
        type: "insurance",
        href: hrefInRow(rowFor(doc, "insurance_certificates", i)),
      });
    }
    return { id, name: field(doc, "name"), docs };
  }
  const out = new Array(ids.length);
  let cursor = 0;
  async function worker() {
    while (cursor < ids.length) {
      const i = cursor++;
      try {
        out[i] = await one(ids[i]);
      } catch (err) {
        out[i] = { id: ids[i], error: String(err) };
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, () => worker()));
  return out;
})()`;

const out = join(dir, `scrape-eval-${batch}.txt`);
writeFileSync(out, expr);
console.log(out, expr.length);