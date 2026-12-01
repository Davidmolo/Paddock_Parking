"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { AddressSuggestion } from "@/app/api/address-search/route";
import { text } from "@/constants/text";

export type AddressSearchFieldProps = {
  address: string;
  city: string;
  onAddressChange: (address: string) => void;
  onCityChange: (city: string) => void;
  onPick?: (row: AddressSuggestion) => void;
  className?: string;
};

export function AddressSearchField({
  address,
  city,
  onAddressChange,
  onCityChange,
  onPick,
  className,
}: AddressSearchFieldProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [query, setQuery] = useState(address);
  const [hits, setHits] = useState<AddressSuggestion[]>([]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setHits([]);
      setSearched(false);
      return;
    }
    const timer = setTimeout(() => {
      setBusy(true);
      setSearched(false);
      fetch(`/api/address-search?q=${encodeURIComponent(q)}`)
        .then((res) => {
          if (!res.ok) throw new Error("search");
          return res.json() as Promise<AddressSuggestion[]>;
        })
        .then((rows) => setHits(Array.isArray(rows) ? rows : []))
        .catch(() => setHits([]))
        .finally(() => {
          setBusy(false);
          setSearched(true);
        });
    }, 320);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function choose(row: AddressSuggestion) {
    onAddressChange(row.address);
    onCityChange(row.city);
    setQuery(row.address);
    setHits([]);
    setOpen(false);
    onPick?.(row);
  }

  return (
    <div ref={box} className={cn("relative space-y-3", className)}>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
          {text.blankYard.addressSearch}
        </span>
        <input
          type="search"
          autoComplete="off"
          value={query}
          aria-label={text.blankYard.addressSearch}
          placeholder={text.blankYard.addressSearchHint}
          onChange={(e) => {
            setQuery(e.target.value);
            onAddressChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)] placeholder:text-[var(--muted)]"
        />
      </label>
      {open && query.trim().length >= 3 && !busy && searched ? (
        hits.length > 0 ? (
          <ul className="absolute left-0 right-0 top-[4.25rem] z-20 max-h-52 overflow-auto rounded-xl border border-[var(--border)] bg-white shadow-lg">
            {hits.map((row) => (
              <li key={row.label}>
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left text-sm text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                  onClick={() => choose(row)}
                >
                  {row.label}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p
            role="status"
            className="absolute left-0 right-0 top-[4.25rem] z-20 rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm text-[var(--muted)] shadow-lg"
          >
            {text.blankYard.addressNotFound}
          </p>
        )
      ) : null}
      {busy ? <p className="text-xs text-[var(--muted)]">{text.blankYard.addressSearching}</p> : null}
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
          {text.blankYard.addressCity}
        </span>
        <input
          value={city}
          aria-label={text.blankYard.addressCity}
          placeholder={text.blankYard.addressCityHint}
          onChange={(e) => onCityChange(e.target.value)}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)] placeholder:text-[var(--muted)]"
        />
      </label>
    </div>
  );
}