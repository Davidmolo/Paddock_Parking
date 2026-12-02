"use client";

import { memo } from "react";
import { Search } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { text } from "@/constants/text";
import type { Invoice, InvoiceCollectionMethod } from "@/lib/api";

export type MethodFilter = InvoiceCollectionMethod | "all";
export type StatusFilter = Invoice["status"] | "all";
export type SortOrder = "newest" | "oldest";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "partial", label: "Partial" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

type Props = {
  search: string;
  onSearch: (value: string) => void;
  method: MethodFilter;
  onMethod: (value: MethodFilter) => void;
  status: StatusFilter;
  onStatus: (value: StatusFilter) => void;
  sort: SortOrder;
  onSort: (value: SortOrder) => void;
  shown: number;
  onClear: () => void;
  canClear: boolean;
};

export const InvoicesFilterCard = memo(function InvoicesFilterCard({
  search,
  onSearch,
  method,
  onMethod,
  status,
  onStatus,
  sort,
  onSort,
  shown,
  onClear,
  canClear,
}: Props) {
  return (
    <Card className="mb-4" interactive={false}>
      <CardBody className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            id="invoice-search"
            type="search"
            className="pl-10"
            placeholder={text.admin.invoicesSearchPlaceholder}
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:flex-wrap sm:items-center">
          <Segmented
            className="w-full sm:w-auto"
            ariaLabel="Collection method"
            value={method}
            onChange={onMethod}
            options={[
              { value: "all", label: text.admin.invoicesFilterAll },
              { value: "ach_debit", label: text.admin.invoicesFilterAch },
              { value: "send_invoice", label: text.admin.invoicesFilterSendInvoice },
            ]}
          />
          <div className="grid w-full gap-2 sm:ml-auto sm:flex sm:w-auto sm:items-center">
            <SelectMenu
              ariaLabel="Status"
              value={status}
              onChange={(next) => onStatus(next as StatusFilter)}
              options={STATUS_OPTIONS}
              className="w-full sm:w-40"
            />
            <SelectMenu
              ariaLabel={text.admin.invoicesSortLabel}
              value={sort}
              onChange={(next) => onSort(next as SortOrder)}
              options={[
                { value: "newest", label: text.admin.invoicesSortNewest },
                { value: "oldest", label: text.admin.invoicesSortOldest },
              ]}
              className="w-full sm:w-40"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-sm text-[var(--muted)]">
          <span>{text.admin.invoicesShownCount(shown)}</span>
          {canClear ? (
            <Button type="button" size="sm" variant="ghost" onClick={onClear}>
              {text.admin.invoicesClearFilters}
            </Button>
          ) : null}
        </div>
      </CardBody>
    </Card>
  );
});