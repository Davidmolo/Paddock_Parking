import type { Invoice } from "@/lib/api";

function parseDay(iso?: string) {
  if (!iso?.trim()) return 0;
  const t = Date.parse(`${iso.trim()}T12:00:00`);
  return Number.isNaN(t) ? 0 : t;
}

/** Newest first = last sync/PMS touch, then QB update, then invoice date (not due date). */
export function invoiceActivityTime(invoice: Invoice) {
  for (const iso of [invoice.pmsUpdatedAt, invoice.qbLastUpdatedAt]) {
    if (!iso?.trim()) continue;
    const t = Date.parse(iso);
    if (!Number.isNaN(t)) return t;
  }
  const issued = parseDay(invoice.issuedAt);
  if (issued) return issued;
  return parseDay(invoice.dueDate);
}