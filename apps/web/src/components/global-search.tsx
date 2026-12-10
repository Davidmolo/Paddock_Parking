"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { endpoints, type GlobalSearchHit } from "@/lib/api";
import { propertyParam } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { Input } from "@/components/ui/input";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<GlobalSearchHit["kind"], string> = {
  customer: text.admin.globalSearchKindCustomer,
  booking: text.admin.globalSearchKindBooking,
  invoice: text.admin.globalSearchKindInvoice,
  collection: text.admin.globalSearchKindCollection,
};

export function GlobalSearch() {
  const router = useRouter();
  const { propertyId } = useApp();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(q.trim());
      setActive(0);
    }, 280);
    return () => window.clearTimeout(t);
  }, [q]);

  const { data: hits = [], isFetching } = useQuery({
    queryKey: ["global-search", debounced, propertyId],
    queryFn: () =>
      endpoints.globalSearch({
        q: debounced,
        propertyId: propertyParam(propertyId),
      }),
    enabled: debounced.length >= 2,
  });

  const showList = open && debounced.length >= 2;
  const activeIndex = hits.length ? Math.min(active, hits.length - 1) : 0;

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const go = useCallback(
    (hit: GlobalSearchHit) => {
      setOpen(false);
      setQ("");
      setDebounced("");
      router.push(hit.path);
    },
    [router],
  );

  function onKeyDown(e: React.KeyboardEvent) {
    if (!showList || hits.length === 0) {
      if (e.key === "Escape") setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % hits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + hits.length) % hits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(hits[activeIndex]!);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative hidden min-w-0 flex-1 sm:block sm:max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
      <Input
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={text.admin.globalSearchPlaceholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className="h-10 pl-9 text-sm"
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-80 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1 shadow-lg"
        >
          {isFetching && hits.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">{text.admin.globalSearchLoading}</li>
          ) : null}
          {!isFetching && hits.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">{text.admin.globalSearchEmpty}</li>
          ) : null}
          {hits.map((hit, i) => (
            <li key={`${hit.kind}-${hit.id}`} role="option" aria-selected={i === activeIndex}>
              <button
                type="button"
                className={cn(
                  "flex w-full flex-col gap-0.5 px-3 py-2 text-left text-sm",
                  i === activeIndex ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-muted)]",
                )}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(hit)}
              >
                <span className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {KIND_LABEL[hit.kind]}
                  </span>
                  <span className="truncate font-medium text-[var(--ink)]">{hit.label}</span>
                </span>
                <span className="truncate text-xs text-[var(--muted)]">{hit.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}