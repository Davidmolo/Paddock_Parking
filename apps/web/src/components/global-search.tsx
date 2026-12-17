"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { endpoints, type GlobalSearchHit } from "@/lib/api";
import { propertyParam } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { Input } from "@/components/ui/input";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";

const GROUP_ORDER: GlobalSearchHit["kind"][] = [
  "property",
  "lot",
  "customer",
  "booking",
  "invoice",
  "collection",
];

const KIND_LABEL: Record<GlobalSearchHit["kind"], string> = {
  property: text.admin.globalSearchKindProperty,
  lot: text.admin.globalSearchKindLot,
  customer: text.admin.globalSearchKindCustomer,
  booking: text.admin.globalSearchKindBooking,
  invoice: text.admin.globalSearchKindInvoice,
  collection: text.admin.globalSearchKindCollection,
};

export function GlobalSearch() {
  const router = useRouter();
  const { propertyId, setPropertyId } = useApp();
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

  const groups = useMemo(() => {
    const byKind = new Map<GlobalSearchHit["kind"], GlobalSearchHit[]>();
    for (const hit of hits) {
      const row = byKind.get(hit.kind) ?? [];
      row.push(hit);
      byKind.set(hit.kind, row);
    }
    return GROUP_ORDER.filter((kind) => byKind.has(kind)).map((kind) => ({
      kind,
      label: KIND_LABEL[kind],
      hits: byKind.get(kind)!,
    }));
  }, [hits]);

  const flatHits = useMemo(() => groups.flatMap((g) => g.hits), [groups]);

  const showList = open && debounced.length >= 2;
  const activeIndex = flatHits.length ? Math.min(active, flatHits.length - 1) : 0;

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const go = useCallback(
    (hit: GlobalSearchHit) => {
      if (hit.propertyId) setPropertyId(hit.propertyId);
      setOpen(false);
      setQ("");
      setDebounced("");
      router.push(hit.path);
    },
    [router, setPropertyId],
  );

  function onKeyDown(e: React.KeyboardEvent) {
    if (!showList || flatHits.length === 0) {
      if (e.key === "Escape") setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % flatHits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + flatHits.length) % flatHits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flatHits[activeIndex]!);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  let optionIndex = 0;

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
          {isFetching && flatHits.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">{text.admin.globalSearchLoading}</li>
          ) : null}
          {!isFetching && flatHits.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">{text.admin.globalSearchEmpty}</li>
          ) : null}
          {groups.map((group) => (
            <li key={group.kind} role="presentation" className="py-1">
              <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {group.label}
              </p>
              <ul role="group" aria-label={group.label}>
                {group.hits.map((hit) => {
                  const i = optionIndex++;
                  return (
                    <li key={`${hit.kind}-${hit.id}`} role="option" aria-selected={i === activeIndex}>
                      <button
                        type="button"
                        className={cn(
                          "flex w-full flex-col gap-0.5 px-3 py-2 text-left text-sm",
                          i === activeIndex
                            ? "bg-[var(--accent-soft)]"
                            : "hover:bg-[var(--surface-muted)]",
                        )}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(hit)}
                      >
                        <span className="truncate font-medium text-[var(--ink)]">{hit.label}</span>
                        <span className="truncate text-xs text-[var(--muted)]">{hit.detail}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}