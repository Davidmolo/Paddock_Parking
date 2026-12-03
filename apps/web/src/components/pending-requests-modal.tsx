"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { endpoints } from "@/lib/api";
import { text } from "@/constants/text";
import { queryKeys } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { PENDING_MODAL_SESSION_KEY } from "@/lib/admin-session";
import { cn } from "@/lib/utils";

export function PendingRequestsModal() {
  const { propertyId, user } = useApp();
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: queryKeys.bookings(propertyId),
    queryFn: () => endpoints.bookings(propertyId === "all" ? undefined : propertyId),
    enabled: Boolean(user),
  });

  const pending = useMemo(() => {
    return (data ?? []).filter((b) => {
      const d = b.decision ?? "pending";
      return d === "pending" || d === "conditional";
    });
  }, [data]);

  useEffect(() => {
    if (!user || pending.length === 0) return;
    if (sessionStorage.getItem(PENDING_MODAL_SESSION_KEY) === "1") return;
    sessionStorage.setItem(PENDING_MODAL_SESSION_KEY, "1");
    setOpen(true);
    void endpoints.sendPendingDigest();
  }, [user, pending.length]);

  if (!open || pending.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[var(--ink)]/50 p-4">
      <div
        role="dialog"
        aria-labelledby="pending-requests-title"
        className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 id="pending-requests-title" className="font-display text-lg font-semibold text-[var(--ink)]">
              {text.admin.pendingPopupTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {text.admin.pendingPopupHint(pending.length)}
            </p>
          </div>
          <button
            type="button"
            aria-label={text.common.close}
            onClick={() => setOpen(false)}
            className={cn(
              "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--muted)]",
              "hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]",
            )}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="max-h-52 overflow-y-auto px-5 py-3 text-sm">
          {pending.slice(0, 8).map((b) => (
            <li key={b.id} className="border-b border-[var(--border)] py-2.5 last:border-0">
              <p className="font-semibold text-[var(--ink)]">{b.customerName}</p>
              <p className="text-xs text-[var(--muted)]">
                {b.phone} · {b.storageDescription || b.lotTypeLabel}
              </p>
            </li>
          ))}
          {pending.length > 8 ? (
            <li className="pt-2 text-xs text-[var(--muted)]">
              +{pending.length - 8} more in {text.admin.bookings}
            </li>
          ) : null}
        </ul>
        <div className="flex gap-2 border-t border-[var(--border)] px-5 py-4">
          <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
            {text.admin.pendingPopupLater}
          </Button>
          <Link href="/bookings" className="flex-1" onClick={() => setOpen(false)}>
            <Button className="w-full">{text.admin.pendingPopupView}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}