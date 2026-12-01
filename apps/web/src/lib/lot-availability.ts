import type { Lot, LotStatus } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

export type LotTenantExtras = {
  tenantName?: string;
  rate?: number;
  phone?: string;
  leaseStart?: string;
  leaseEnd?: string;
};

export type SitePlanLotMeta = {
  statusLabel: string;
  tenant?: string;
  rate?: number;
  phone?: string;
  leaseStart?: string;
  leaseEnd?: string;
  availableOn?: string;
  vacantSince?: string;
  vacantDays?: number | null;
  lastTenant?: string;
  size?: string;
  detail: string;
};

export function lotStatusLabel(status: LotStatus) {
  if (status === "available_soon") return "Available soon";
  if (status === "available") return "Available";
  if (status === "occupied") return "Occupied";
  if (status === "reserved") return "Reserved";
  return "Maintenance";
}

/** Round foot numbers in a size string (e.g. 24.5 ft → 25 ft). */
export function formatLotSizeFeet(size: string) {
  if (!size?.trim()) return size ?? "";
  return size.replace(/(\d+(?:\.\d+)?)(\s*(?:ft|feet)\b)/gi, (_, n, unit) => {
    const feet = Math.round(Number(n));
    return `${feet}${unit}`;
  });
}

export function tenantDisplayName(lot: Lot, extras?: LotTenantExtras) {
  if (lot.status === "available") return lot.lastTenantName?.trim() || undefined;
  return extras?.tenantName?.trim() || lot.customerName?.trim() || undefined;
}

export function formatShortDate(iso?: string) {
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Days since vacantSince (for available spots). */
export function vacantDaysSince(iso?: string): number | null {
  if (!iso) return null;
  const start = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const ms = Date.now() - start.getTime();
  return Math.max(0, Math.floor(ms / 86400000));
}

export function vacantDays(lot: Lot): number | null {
  if (lot.status !== "available") return null;
  return vacantDaysSince(lot.vacantSince);
}

/**
 * Hover / map detail line.
 * - available_soon → date + who is vacating (current tenant)
 * - available → vacant N days + last tenant if we still know them
 */
export function lotHoverDetail(
  lot: Lot,
  opts?: { tenantName?: string; rate?: number; phone?: string; leaseStart?: string; leaseEnd?: string },
): string {
  const rate = formatCurrency(opts?.rate ?? lot.monthlyRate);
  const current =
    opts?.tenantName?.trim() || lot.customerName?.trim() || undefined;
  const last = lot.lastTenantName?.trim() || undefined;

  if (lot.status === "available_soon") {
    const when = formatShortDate(lot.availableOn) ?? "date TBD";
    const vacating = current
      ? ` · Vacating: ${current}`
      : last
        ? ` · Was: ${last}`
        : "";
    return `Available on ${when}${vacating} · ${rate}/mo`;
  }

  if (lot.status === "available") {
    const days = vacantDays(lot);
    const since = formatShortDate(lot.vacantSince);
    const who = last
      ? ` · Last tenant: ${last}`
      : current
        ? ` · Was: ${current}`
        : "";
    if (days != null && since) {
      return `Vacant ${days} day${days === 1 ? "" : "s"} (since ${since})${who} · ${rate}/mo`;
    }
    if (days != null) {
      return `Vacant ${days} day${days === 1 ? "" : "s"}${who} · ${rate}/mo`;
    }
    return `Available${who} · ${rate}/mo`;
  }

  if (current) {
    const bits = [current];
    if (opts?.phone) bits.push(opts.phone);
    const start = formatShortDate(opts?.leaseStart);
    const end = formatShortDate(opts?.leaseEnd);
    if (start) bits.push(`since ${start}`);
    if (end) bits.push(`until ${end}`);
    bits.push(`${rate}/mo`);
    return bits.join(" · ");
  }
  return `${rate}/mo · click to edit`;
}

/** Structured hover meta for site-plan iframes (paddock maps). */
export function buildSitePlanLotMeta(
  lot: Lot,
  extras?: LotTenantExtras,
): SitePlanLotMeta {
  const statusLabel = lotStatusLabel(lot.status);
  const tenant = tenantDisplayName(lot, extras);
  const rate = extras?.rate ?? lot.monthlyRate;
  const phone =
    lot.status === "available"
      ? undefined
      : extras?.phone?.trim() || undefined;
  const leaseStart = extras?.leaseStart
    ? formatShortDate(extras.leaseStart) ?? extras.leaseStart
    : undefined;
  const leaseEnd = extras?.leaseEnd
    ? formatShortDate(extras.leaseEnd) ?? extras.leaseEnd
    : undefined;
  const availableOn =
    lot.status === "available_soon" && lot.availableOn
      ? formatShortDate(lot.availableOn) ?? lot.availableOn
      : undefined;
  const vacantSince =
    lot.status === "available" && lot.vacantSince
      ? formatShortDate(lot.vacantSince) ?? lot.vacantSince
      : undefined;
  const vacantDayCount =
    lot.status === "available" ? vacantDays(lot) : null;
  const lastTenant =
    lot.status === "available" ? lot.lastTenantName?.trim() : undefined;

  return {
    statusLabel,
    tenant,
    rate,
    phone,
    leaseStart,
    leaseEnd,
    availableOn,
    vacantSince,
    vacantDays: vacantDayCount,
    lastTenant,
    size: formatLotSizeFeet(lot.size),
    detail: lotHoverDetail(lot, extras),
  };
}
