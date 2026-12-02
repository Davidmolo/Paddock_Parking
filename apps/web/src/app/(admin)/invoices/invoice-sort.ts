import type { Invoice } from "@/lib/api";

/** Newest first = recent PMS/QB activity, not only due date. */
export function invoiceActivityTime(invoice: Invoice) {
  const activity = invoice.pmsUpdatedAt || invoice.qbLastUpdatedAt;
  if (activity) {
    const t = Date.parse(activity);
    if (!Number.isNaN(t)) return t;
  }
  const issued = invoice.issuedAt
    ? Date.parse(`${invoice.issuedAt}T12:00:00`)
    : 0;
  const due = invoice.dueDate
    ? Date.parse(`${invoice.dueDate}T12:00:00`)
    : 0;
  return Math.max(issued, due);
}