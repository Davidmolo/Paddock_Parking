"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { endpoints } from "@/lib/api";
import { text } from "@/constants/text";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePortalEmail } from "./portal-email";

const SESSION_KEY = "pp_portal_alerts";

export function PortalAlerts() {
  const email = usePortalEmail();
  const { data } = useQuery({
    queryKey: ["portal-home", email],
    queryFn: () => endpoints.portalHome(email),
    enabled: Boolean(email),
  });
  const [open, setOpen] = useState(false);

  const items = useMemo(() => {
    if (!data) return [];
    const lines: string[] = [];
    if (data.balanceDue > 0 || data.paymentStatus === "past_due") {
      lines.push(text.portal.alertPastDue(formatCurrency(data.balanceDue)));
    }
    if (data.docsOwed) lines.push(text.portal.alertDocs);
    if ((data.owedPlates?.length ?? 0) > 0) {
      lines.push(text.portal.alertPlates(data.owedPlates!.length));
    }
  const coi = data.insuranceStatus;
    if (coi === "expiring" || coi === "expired" || coi === "missing") {
      lines.push(text.portal.alertCoi);
    }
    if (data.daysLeft != null && data.daysLeft >= 0 && data.daysLeft <= 60) {
      lines.push(text.portal.alertRenewal);
    }
    if (!data.achAuthOnFile && data.autoPull) {
      lines.push(text.portal.achAuthHint);
    }
    return lines;
  }, [data]);

  useEffect(() => {
    if (items.length === 0) return;
    if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    sessionStorage.setItem(SESSION_KEY, "1");
    setOpen(true);
  }, [items.length]);

  if (!open || items.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[var(--ink)]/50 p-4">
      <div
        role="dialog"
        className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">{text.portal.alertTitle}</h2>
          <button
            type="button"
            aria-label={text.common.close}
            onClick={() => setOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="list-disc space-y-2 px-8 py-4 text-sm text-[var(--ink)]">
          {items.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 border-t border-[var(--border)] px-5 py-4">
          {data && data.balanceDue > 0 ? (
            <Link href="/portal/invoices" className="flex-1" onClick={() => setOpen(false)}>
              <Button variant="secondary" className="w-full">
                {text.portal.invoices}
              </Button>
            </Link>
          ) : null}
          <Link href="/portal/finish" className="flex-1" onClick={() => setOpen(false)}>
            <Button className="w-full">{text.portal.toFinish}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}