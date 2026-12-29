"use client";

import { memo } from "react";
import { text } from "@/constants/text";
import { Skeleton } from "@/components/ui/skeleton";
import { QuickBooksYardRow } from "./quickbooks-yard-row";
import type { QuickBooksConnectionRow, QuickBooksYardCatalogRow } from "./types";

type Props = {
  loading: boolean;
  yards: QuickBooksYardCatalogRow[];
  connectionByProperty: Map<string, QuickBooksConnectionRow>;
  ready: boolean;
  connectingPropertyId: string | null;
  onConnect: (propertyId: string) => void;
};

export const QuickBooksYardsTable = memo(function QuickBooksYardsTable({
  loading,
  yards,
  connectionByProperty,
  ready,
  connectingPropertyId,
  onConnect,
}: Props) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
        {text.admin.quickBooksYardsTitle}
      </h3>
      <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            <tr>
              <th className="px-4 py-3">{text.admin.quickBooksColYard}</th>
              <th className="px-4 py-3">{text.admin.quickBooksCompany}</th>
              <th className="w-0 whitespace-nowrap px-4 py-3">
                {text.admin.quickBooksColStatus}
              </th>
              <th className="w-12 px-4 py-3 text-right">
                <span className="sr-only">{text.admin.quickBooksColAction}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3" colSpan={4}>
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              : yards.map((row) => (
                  <QuickBooksYardRow
                    key={row.propertyId}
                    row={row}
                    linked={connectionByProperty.get(row.propertyId)}
                    ready={ready}
                    connecting={connectingPropertyId === row.propertyId}
                    onConnect={onConnect}
                  />
                ))}
          </tbody>
        </table>
      </div>
      {!ready ? (
        <p className="mt-2 text-sm text-[var(--danger)]">
          {text.admin.quickBooksKeysMissingHint}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-[var(--muted)]">
        {text.admin.quickBooksYardsHint}
      </p>
    </div>
  );
});