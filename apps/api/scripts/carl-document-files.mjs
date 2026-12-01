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

export function carlDisplayName(docName, href) {
  const file = basenameFromHref(href);
  if (file && (isPhotoIdHint(file) || isPhotoIdHint(docName))) return file;
  if (/^\d+\s+photo\s*id\.pdf$/i.test(String(docName || "").trim()) && file) {
    return file;
  }
  return (docName || file || "Document").trim();
}