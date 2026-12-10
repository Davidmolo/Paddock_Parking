import Link from "next/link";
import type { CustomerSummary } from "@/lib/api";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";

export function CustomerCompanyCell({
  customer,
  href,
  className,
}: {
  customer: CustomerSummary;
  href?: string;
  className?: string;
}) {
  const company = customer.name.trim();
  const poc = customer.contactName.trim();
  const body = (
    <>
      <p className="truncate font-medium text-[var(--ink)]">{company || poc || "—"}</p>
      {company && poc && poc !== company ? (
        <p className="truncate text-xs text-[var(--muted)]">{poc}</p>
      ) : null}
      {customer.usesElectricity || customer.usesWater ? (
        <p className="truncate text-xs text-[var(--muted)]">
          {[customer.usesElectricity ? text.admin.electricity : "", customer.usesWater ? text.admin.water : ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </>
  );
  if (!href) return <div className={className}>{body}</div>;
  return (
    <Link href={href} className={cn("block", className)}>
      {body}
    </Link>
  );
}

export function CustomerEmailCell({ email }: { email: string }) {
  const value = email.trim();
  if (!value) return <span className="text-[var(--muted)]">—</span>;
  return (
    <a
      href={`mailto:${value}`}
      className="truncate text-[var(--ink)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {value}
    </a>
  );
}

export function CustomerPhoneCell({ phone }: { phone: string }) {
  const value = phone.trim();
  if (!value) return <span className="text-[var(--muted)]">—</span>;
  const tel = value.replace(/[^\d+]/g, "");
  return (
    <a
      href={`tel:${tel}`}
      className="whitespace-nowrap tabular-nums text-[var(--ink)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {value}
    </a>
  );
}