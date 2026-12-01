import { cn } from "@/lib/utils";
import {
  formatStreetCity,
  PROPERTY_SHORT_NAME,
  shortNameFromAddress,
  yardFullName,
} from "@/lib/property-display";

export type YardNameBlockProps = {
  propertyId?: string;
  name: string;
  fullName?: string;
  address?: string;
  city?: string;
  showAddress?: boolean;
  titleClassName?: string;
  fullClassName?: string;
  addressClassName?: string;
};

type YardLike = {
  id: string;
  name: string;
  fullName?: string;
  address?: string;
  city?: string;
};

export function YardCell({
  propertyId,
  yards,
  showAddress,
  titleClassName,
  fullClassName,
  addressClassName,
}: {
  propertyId?: string;
  yards: YardLike[];
  showAddress?: boolean;
  titleClassName?: string;
  fullClassName?: string;
  addressClassName?: string;
}) {
  const yard = propertyId ? yards.find((item) => item.id === propertyId) : undefined;
  if (!yard) return <span className="text-[var(--muted)]">—</span>;
  return (
    <YardNameBlock
      propertyId={yard.id}
      name={yard.name}
      fullName={yard.fullName}
      address={yard.address}
      city={yard.city}
      showAddress={showAddress}
      titleClassName={titleClassName}
      fullClassName={fullClassName}
      addressClassName={addressClassName}
    />
  );
}

export function YardNameBlock({
  propertyId,
  name,
  fullName,
  address,
  city,
  showAddress,
  titleClassName,
  fullClassName,
  addressClassName,
}: YardNameBlockProps) {
  const trimmed = name.trim();
  const short =
    propertyId && PROPERTY_SHORT_NAME[propertyId]
      ? PROPERTY_SHORT_NAME[propertyId]
      : trimmed || (address?.trim() ? shortNameFromAddress(address) : "—");
  const full = yardFullName(propertyId, short, address, fullName);
  const showFull = Boolean(full && full !== short);
  const addressLine = showAddress ? formatStreetCity(address, city) : "";

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className={cn("truncate font-semibold text-[var(--ink)]", titleClassName)}>{short}</span>
      {showFull ? (
        <span className={cn("text-sm font-medium leading-snug text-[var(--ink)]/90", fullClassName)}>
          {full}
        </span>
      ) : null}
      {addressLine ? (
        <span className={cn("text-xs leading-snug text-[var(--muted)]", addressClassName)}>{addressLine}</span>
      ) : null}
    </div>
  );
}