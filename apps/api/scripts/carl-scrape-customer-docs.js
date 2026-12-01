/**
 * Run in the browser on https://www.paddockparking.com/admin/ while logged in.
 * Paste into DevTools console, or run via browser_cdp Runtime.evaluate (awaitPromise: true).
 *
 * Fixes the Nov 30 scrape: do not use file input's closest('div') — that often
 * resolves to a shared wrapper and repeats the first document link.
 */
export function carlScrapeCustomerDocs(ids, { concurrency = 6 } = {}) {
  const field = (doc, name) => {
    const el = doc.querySelector(`[name="${name}"]`);
    if (!el) return "";
    if (el.type === "checkbox") return el.checked ? "1" : "";
    return el.value || "";
  };

  function rowFor(doc, prefix, i) {
    const anchor =
      doc.querySelector(`[name="${prefix}-${i}-name"]`) ||
      doc.querySelector(`[name="${prefix}-${i}-id"]`) ||
      doc.querySelector(`[name="${prefix}-${i}-document_type"]`);
  return (
      anchor?.closest("tr") ||
      anchor?.closest(".form-row") ||
      anchor?.closest(".grp-row") ||
      anchor?.closest("fieldset")?.querySelectorAll(".form-row")?.[i]
    );
  }

  function hrefInRow(row) {
    if (!row) return "";
    const links = [...row.querySelectorAll("a[href]")]
      .map((a) => a.href)
      .filter((h) => /storage\.googleapis\.com/i.test(h));
    if (!links.length) return "";
    return links[links.length - 1];
  }

  async function one(id) {
    const html = await (
      await fetch(`/admin/customers/customer/${id}/change/`, {
        credentials: "same-origin",
      })
    ).text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    if (doc.querySelector("#login-form")) {
      return { id, error: "not_logged_in" };
    }

    const lots = [...(doc.querySelector('[name="assigned_lots"]')?.selectedOptions || [])].map(
      (o) => o.textContent.replace(/\s+/g, " ").trim(),
    );

    const docs = [];
    const n = Number(field(doc, "documents-TOTAL_FORMS") || 0);
    for (let i = 0; i < n; i++) {
      const name = field(doc, `documents-${i}-name`);
      if (!name) continue;
      const row = rowFor(doc, "documents", i);
      docs.push({
        name,
        type: field(doc, `documents-${i}-document_type`),
        href: hrefInRow(row),
      });
    }

    const insN = Number(field(doc, "insurance_certificates-TOTAL_FORMS") || 0);
    for (let i = 0; i < insN; i++) {
      if (!field(doc, `insurance_certificates-${i}-id`) && !field(doc, `insurance_certificates-${i}-insurance_company`)) {
        continue;
      }
      const row = rowFor(doc, "insurance_certificates", i);
      docs.push({
        name: field(doc, `insurance_certificates-${i}-insurance_company`) || "Insurance",
        type: "insurance",
        href: hrefInRow(row),
      });
    }

    return { id, name: field(doc, "name"), lots, docs };
  }

  return (async () => {
    const list = ids.map(String);
    const out = new Array(list.length);
    let cursor = 0;
    async function worker() {
      while (cursor < list.length) {
        const i = cursor++;
        try {
          out[i] = await one(list[i]);
        } catch (err) {
          out[i] = { id: list[i], error: String(err) };
        }
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    return out;
  })();
}