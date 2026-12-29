"use client";

import { memo } from "react";
import { Link2, Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";
import type { QuickBooksConnectionRow, QuickBooksYardCatalogRow } from "./types";

type Props = {
  row: QuickBooksYardCatalogRow;
  linked?: QuickBooksConnectionRow;
  ready: boolean;
  connecting: boolean;
  onConnect: (propertyId: string) => void;
};

const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--accent-ink)] disabled:cursor-not-allowed disabled:opacity-40";

export const QuickBooksYardRow = memo(function QuickBooksYardRow({
  row,
  linked,
  ready,
  connecting,
  onConnect,
}: Props) {
  return (
    <tr className="bg-[var(--surface)]">
      <td className="px-4 py-3 font-medium text-[var(--ink)]">{row.shortName}</td>
      <td className="px-4 py-3 text-[var(--ink)]">
        {row.company ? (
          row.company
        ) : (
          <span className="text-[var(--muted)]">
            {text.admin.quickBooksCompanyUnset}
          </span>
        )}
      </td>
      <td className="w-0 whitespace-nowrap px-4 py-3">
        <div className="flex w-fit flex-col items-start gap-0.5">
          <Badge tone={linked ? "success" : "warning"}>
            {linked
              ? text.admin.quickBooksRowConnected
              : text.admin.quickBooksRowPending}
          </Badge>
          {linked ? (
            <span className="text-xs text-[var(--muted)]">{linked.connectedAt}</span>
          ) : null}
        </div>
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          className={cn(iconBtn, "ml-auto")}
          disabled={connecting || !ready}
          title={
            !ready
              ? text.admin.quickBooksKeysMissingHint
              : linked
                ? text.admin.quickBooksReconnectYard
                : text.admin.quickBooksConnectYard
          }
          aria-label={
            linked
              ? text.admin.quickBooksReconnectYardAria
              : text.admin.quickBooksConnectYardAria
          }
          onClick={() => onConnect(row.propertyId)}
        >
          {connecting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : linked ? (
            <RefreshCw className="h-4 w-4" />
          ) : (
            <Link2 className="h-4 w-4" />
          )}
        </button>
      </td>
    </tr>
  );
});