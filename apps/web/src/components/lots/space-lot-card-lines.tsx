import type { Lot, LotStatus } from "@/lib/api";
import type { YardSpace, YardSpaceStatus } from "@/components/lots/types";
import { formatCurrency, formatFeet } from "@/lib/utils";
import {
  formatLotSizeFeet,
  formatShortDate,
  lotStatusLabel,
  vacantDaysSince,
} from "@/lib/lot-availability";
import { text } from "@/constants/text";

type TenantLine = {
  name?: string;
  phone?: string;
  leaseStart?: string;
  leaseEnd?: string;
};

function StatusExtra({
  status,
  availableOn,
  vacantSince,
  statusKind,
}: {
  status: string;
  availableOn?: string;
  vacantSince?: string;
  statusKind: LotStatus | YardSpaceStatus;
}) {
  const soon =
    statusKind === "available_soon" && availableOn
      ? formatShortDate(availableOn) ?? availableOn
      : null;
  const vacant =
    statusKind === "available" && vacantSince
      ? formatShortDate(vacantSince) ?? vacantSince
      : null;
  const days =
    statusKind === "available" && vacantSince ? vacantDaysSince(vacantSince) : null;

  return (
    <>
      <p className="text-xs text-[var(--muted)]">{status}</p>
      {soon ? (
        <p className="text-[11px] text-[var(--muted)]">
          Available on {soon}
        </p>
      ) : null}
      {vacant ? (
        <p className="text-[11px] text-[var(--muted)]">
          {days != null
            ? `Vacant ${days} day${days === 1 ? "" : "s"} · since ${vacant}`
            : `Vacant since ${vacant}`}
        </p>
      ) : null}
    </>
  );
}

export function PaddockSpaceCardLines({
  lot,
  tenant,
  yardName,
}: {
  lot: Lot;
  tenant?: TenantLine;
  yardName?: string;
}) {
  const who =
    lot.status === "available"
      ? lot.lastTenantName
      : tenant?.name ?? lot.customerName;
  const phone = lot.status === "available" ? undefined : tenant?.phone;
  const start = tenant?.leaseStart ? formatShortDate(tenant.leaseStart) : null;
  const end = tenant?.leaseEnd ? formatShortDate(tenant.leaseEnd) : null;

  return (
  <div className="space-y-1">
      <StatusExtra
        status={`${lot.lotTypeLabel}${lot.acres != null ? ` · ${lot.acres} ac` : ""} · ${lotStatusLabel(lot.status)}`}
        availableOn={lot.availableOn}
        vacantSince={lot.vacantSince}
        statusKind={lot.status}
      />
      <p className="text-xs text-[var(--muted)]">{formatLotSizeFeet(lot.size)}</p>
      <p className="text-sm font-medium">
        {formatCurrency(lot.monthlyRate)}
        <span className="text-[var(--muted)]">/mo</span>
      </p>
      <p className="truncate text-[11px] text-[var(--muted)]">
        {who ?? (lot.status === "available" ? "—" : "Unassigned")}
        {yardName ? ` · ${yardName}` : ""}
      </p>
      {phone ? (
        <p className="truncate text-[11px] text-[var(--muted)]">{phone}</p>
      ) : null}
      {start || end ? (
        <p className="text-[11px] text-[var(--muted)]">
          {[start ? `Since ${start}` : null, end ? `Until ${end}` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

export function CustomSpaceCardLines({ space }: { space: YardSpace }) {
  const status = space.status ?? "available";
  const who = space.customerName;

  return (
    <div className="space-y-1">
      <StatusExtra
        status={`${text.blankYard[space.use]} · ${text.blankYard.spaceStatus[status]}`}
        availableOn={space.availableOn}
        vacantSince={space.vacantSince}
        statusKind={status}
      />
      <p className="text-xs text-[var(--muted)]">
        {formatFeet(space.length)} × {formatFeet(space.width)} {text.blankYard.ft}
      </p>
      <p className="text-sm font-medium">
        {formatCurrency(space.monthlyRate ?? 0)}
        <span className="text-[var(--muted)]">/mo</span>
      </p>
      <p className="truncate text-[11px] text-[var(--muted)]">
        {who || text.blankYard.spaceUnassigned}
      </p>
      {space.phone ? (
        <p className="truncate text-[11px] text-[var(--muted)]">{space.phone}</p>
      ) : null}
      {space.leaseStart || space.leaseEnd ? (
        <p className="text-[11px] text-[var(--muted)]">
          {[
            space.leaseStart ? `${text.blankYard.spaceSince} ${space.leaseStart}` : null,
            space.leaseEnd ? `${text.blankYard.spaceUntil} ${space.leaseEnd}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </div>
  );
}