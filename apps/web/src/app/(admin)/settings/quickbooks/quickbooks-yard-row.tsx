"use client";

import { memo } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { text } from "@/constants/text";
import type { QuickBooksConnectionRow, QuickBooksYardCatalogRow } from "./types";

type Props = {
  row: QuickBooksYardCatalogRow;
  linked?: QuickBooksConnectionRow;
  ready: boolean;
  connecting: boolean;
  onConnect: (propertyId: string) => void;
};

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
      <td className="px-4 py-3 text-[var(--ink)]">{row.company}</td>
      <td className="px-4 py-3">
        <Badge tone={linked ? "success" : "warning"}>
          {linked
            ? text.admin.quickBooksRowConnected
            : text.admin.quickBooksRowPending}
        </Badge>
      </td>
      <td className="px-4 py-3 text-right">
        {linked ? (
          <span className="text-xs text-[var(--muted)]">{linked.connectedAt}</span>
        ) : ready ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={connecting}
            onClick={() => onConnect(row.propertyId)}
          >
            <Link2 className="mr-1.5 h-3.5 w-3.5" />
            {connecting
              ? text.admin.quickBooksConnectOpening
              : text.admin.quickBooksConnectYard}
          </Button>
        ) : (
          "—"
        )}
      </td>
    </tr>
  );
});