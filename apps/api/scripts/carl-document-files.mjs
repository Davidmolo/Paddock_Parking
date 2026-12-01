/** Shared Carl file naming — keep original extensions (JPG Photo ID, not forced .pdf). */

export function basenameFromHref(href) {
  if (!href) return "";
  try {
    const path = new URL(href).pathname;
    return decodeURIComponent(path.split("/").pop() || "");
  } catch {
    const tail = String(href).split("/").pop() || "";
    return decodeURIComponent(tail.split("?")[0]);
  }
}

export function sanitizeFilename(name) {
  return String(name || "document")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

export function isPhotoIdHint(text) {
  return /photo\s*id|dl[_\s-]?front|driver.?licen|license\s*front/i.test(
    String(text || ""),
  );
}

export function carlStoragePath(carlId, href, fallbackName, kind) {
  const fromUrl = basenameFromHref(href);
  const base = fromUrl || sanitizeFilename(fallbackName);
  const ext =
    base.match(/\.[a-z0-9]+$/i)?.[0] ||
    (isPhotoIdHint(`${base} ${fallbackName}`) ? ".jpg" : ".pdf");
  const stem = base.replace(/\.[a-z0-9]+$/i, "") || `document`;
  const file =
    base.includes(".") || fromUrl ? base : `${stem}${kind === "lease" ? "" : ext}`;
  return `carl/${carlId}/${sanitizeFilename(file)}`;
}

export function carlDocumentIntent(kind, name) {
  const label = String(name || "").toLowerCase();
  if (/photo\s*id|driver\s*licen|license\s*front|dl[_\s-]?front/i.test(label)) {
    return "photo_id";
  }
  if (kind === "lease" || /\blease\b/.test(label)) return "lease";
  if (/ach|authorization/.test(label)) return "ach";
  if (kind === "insurance" || /insurance|coi|certificate/.test(label)) {
    return "insurance";
  }
  return "any";
}

export function carlFilenameHints(filename) {
  const fn = String(filename || "").toLowerCase();
  return {
    photo: /photo\s*id|driver|licen|dl[_\s-]?front|\.heic$|\.heif$/.test(fn),
    lease: /\blease\b/.test(fn) && !/photo\s*id/.test(fn),
    ach: /ach|authorization/.test(fn),
    insurance: /insurance|coi|certificate/.test(fn),
    image: /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(fn),
  };
}

export function sniffCarlPdfBuffer(buf, filename) {
  const text = buf.subarray(0, 50_000).toString("latin1");
  const achStrong =
    /authorization to debit/i.test(text) ||
    /automated clearing house/i.test(text) ||
    (/\brouting\s*(number|#)/i.test(text) && /account\s*number/i.test(text)) ||
    /voided check/i.test(text);
  if (achStrong && (/\bACH\b/.test(text) || buf.length < 12_000)) {
    return "ach";
  }
  if (
    /certificate of insurance|additional insured|liability|policy number|acord/i.test(
      text,
    )
  ) {
    return "insurance";
  }
  if (
    /lease agreement|lessor|lessee|monthly rent|rental agreement|paddock parking/i.test(
      text,
    )
  ) {
    return "lease";
  }
  const fn = String(filename || "").toLowerCase();
  if (/ach|authorization/.test(fn) && !/\blease\b/.test(fn)) return "ach";
  if (/\blease\b/.test(fn) && !/ach/.test(fn)) return "lease";
  if (/insurance|coi/.test(fn)) return "insurance";
  return "unknown";
}

export function carlPdfFitsDoc(buf, filename, kind, name) {
  const intent = carlDocumentIntent(kind, name);
  const sniffed = sniffCarlPdfBuffer(buf, filename);
  const label = String(name || "").toLowerCase();
  const hints = carlFilenameHints(filename);
  if (intent === "photo_id") {
    if (hints.image) return true;
    if (sniffed === "ach" || sniffed === "insurance" || sniffed === "lease") {
      return false;
    }
    return (
      hints.photo ||
      /photo\s*id|driver|licen|dl[_\s-]?front/i.test(label)
    );
  }
  if (intent === "any") {
    return sniffed !== "ach" || /ach|authorization/i.test(label);
  }
  if (intent === "ach") return sniffed === "ach";
  if (intent === "insurance") {
    return (
      sniffed === "insurance" ||
      (sniffed === "unknown" &&
        (hints.insurance || /insurance|coi|certificate/.test(label)))
    );
  }
  if (intent === "lease") {
    if (sniffed === "ach" || sniffed === "insurance") return false;
    if (hints.photo) return false;
    if (sniffed === "lease") return hints.lease || /\blease\b/.test(label);
    return sniffed === "unknown" && hints.lease;
  }
  return true;
}

export function carlFileKeyFromHref(href) {
  const raw = String(href || "").trim();
  if (!raw) return "";
  try {
    return new URL(raw)
      .pathname.replace(/^\//, "")
      .replace(/^paddock-parking-files\//, "");
  } catch {
    const match = raw.match(
      /(?:customer_documents|form_submission_uploads)\/[^\s?#]+/i,
    );
    return match ? match[0] : "";
  }
}

export function carlSourceFileName(href, fallback) {
  const key = carlFileKeyFromHref(href);
  if (key) return basenameFromHref(key);
  return String(fallback || "").trim();
}

export function carlDisplayName(docName, href) {
  const file = basenameFromHref(href);
  if (file && (isPhotoIdHint(file) || isPhotoIdHint(docName))) return file;
  if (/^\d+\s+photo\s*id\.pdf$/i.test(String(docName || "").trim()) && file) {
    return file;
  }
  return (docName || file || "Document").trim();
}