"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Pencil, RefreshCw } from "lucide-react";
import {
  endpoints,
  type Invoice,
  type InvoiceCollectionMethod,
} from "@/lib/api";
import { propertyParam } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { PageTransition, Stagger, StaggerItem } from "@/components/ui/motion";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  InvoicesFilterCard,
  type MethodFilter,
  type SortOrder,
  type StatusFilter,
} from "./invoices-filter-card";
import { InvoiceEditSheet } from "./invoice-edit-sheet";
import type { InvoiceEditTarget } from "./types";
import { invoiceActivityTime } from "./invoice-sort";
import { usePagination } from "@/hooks/use-pagination";
import { cn, formatCurrency } from "@/lib/utils";
import { ListPagination } from "@/components/ui/list-pagination";
import { YardCell } from "@/components/yard-name-block";
import { text } from "@/constants/text";

const statusTone = {
  paid: "success",
  open: "info",
  overdue: "danger",
  partial: "warning",
} as const;

function formatDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function methodShort(method?: InvoiceCollectionMethod) {
  if (method === "ach_debit") return "ACH debit";
  if (method === "send_invoice") return "Invoice";
  return "—";
}

export default function InvoicesPage() {
  const { propertyId, properties } = useApp();
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<MethodFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [qbMsg, setQbMsg] = useState("");
  const [qbErr, setQbErr] = useState("");
  const [editInvoice, setEditInvoice] = useState<InvoiceEditTarget | null>(
    null,
  );

  const qbStatus = useQuery({
    queryKey: ["quickbooks-status"],
    queryFn: () => endpoints.quickBooksStatus(),
    staleTime: 60_000,
  });

  const qbSync = useMutation({
    mutationFn: () =>
      endpoints.quickBooksSync(
        propertyId && propertyId !== "all" ? propertyId : undefined,
      ),
    onSuccess: (result) => {
      const errLine = result.errors?.map((e) => e.error).filter(Boolean).join(" ");
      if (errLine) {
        setQbMsg("");
        setQbErr(errLine);
      } else {
        setQbErr("");
        setQbMsg(result.summary || "Sync complete");
      }
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["quickbooks-status"] });
    },
    onError: (err: unknown) => {
      setQbMsg("");
      setQbErr(
        err instanceof Error ? err.message : "QuickBooks sync failed",
      );
    },
  });

  const qbPush = useMutation({
    mutationFn: () =>
      endpoints.quickBooksPushPending(
        propertyId && propertyId !== "all" ? propertyId : undefined,
      ),
    onSuccess: (result) => {
      setQbErr("");
      setQbMsg(
        text.admin.invoicesPushPendingSummary(
          result.pushed,
          result.attempted,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["quickbooks-status"] });
    },
    onError: (err: unknown) => {
      setQbMsg("");
      setQbErr(
        err instanceof Error ? err.message : "QuickBooks push failed",
      );
    },
  });

  const qbBusy = qbSync.isPending || qbPush.isPending;

  const qbConnected = Boolean(qbStatus.data?.connected);
  const qbEnv = qbStatus.data?.environment ?? "sandbox";
  const qbSummary = qbStatus.data?.lastSyncSummary ?? "";

  const { data, isPending } = useQuery({
    queryKey: ["invoices", propertyId],
    queryFn: () =>
      endpoints.invoices({
        propertyId: propertyParam(propertyId),
      }),
  });

  const summary = useMemo(() => {
    const rows = data ?? [];
    const unpaid = rows.filter((i) => i.status !== "paid");
    const ach = unpaid.filter((i) => i.collectionMethod === "ach_debit");
    const inv = unpaid.filter((i) => i.collectionMethod === "send_invoice");
    const overdue = unpaid.filter((i) => i.status === "overdue");
    return {
      achDue: ach.reduce((s, i) => s + (i.balance ?? i.amount), 0),
      achCount: ach.length,
      invoiceDue: inv.reduce((s, i) => s + (i.balance ?? i.amount), 0),
      invoiceCount: inv.length,
      overdueDue: overdue.reduce((s, i) => s + (i.balance ?? i.amount), 0),
      overdueCount: overdue.length,
    };
  }, [data]);

  const rows = useMemo(() => {
    let list = data ?? [];
    if (method !== "all") {
      list = list.filter((i) => i.collectionMethod === method);
    }
    if (status !== "all") {
      list = list.filter((i) => i.status === status);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((i) => {
        const haystack = [
          i.customerName,
          i.number,
          i.id,
          i.status,
          i.collectionLabel,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
    }
    list = [...list].sort((a, b) => {
      const da = invoiceActivityTime(a);
      const db = invoiceActivityTime(b);
      if (db !== da) return sort === "newest" ? db - da : da - db;
      const qa = a.quickbooksId ? 1 : 0;
      const qb = b.quickbooksId ? 1 : 0;
      return qb - qa;
    });
    return list;
  }, [data, method, status, search, sort]);

  const paging = usePagination(rows);

  const canClear =
    method !== "all" ||
    status !== "all" ||
    Boolean(search.trim()) ||
    sort !== "newest";

  const clearFilters = () => {
    setMethod("all");
    setStatus("all");
    setSearch("");
    setSort("newest");
  };

  return (
    <PageTransition>
      <InvoiceEditSheet
        invoice={editInvoice}
        onClose={() => setEditInvoice(null)}
        onSaved={(message) => {
          setQbErr("");
          setQbMsg(message);
          void queryClient.invalidateQueries({ queryKey: ["invoices"] });
        }}
        onError={(message) => {
          setQbMsg("");
          setQbErr(message);
        }}
      />
      <PageHeader
        title="Invoice"
        subtitle="Scheduled / on-time charges — ACH debit first, send invoice when ACH is not authorized. Past due moves to Financials → Aging."
        action={
          <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            {qbConnected ? (
              <>
                <Button
                  className="w-full sm:w-auto"
                  disabled={qbBusy}
                  onClick={() => qbSync.mutate()}
                >
                  <RefreshCw
                    className={
                      qbSync.isPending ? "h-4 w-4 animate-spin" : "h-4 w-4"
                    }
                  />
                  {text.admin.invoicesSyncFromQb}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full sm:w-auto"
                  disabled={qbBusy}
                  onClick={() => qbPush.mutate()}
                >
                  {text.admin.invoicesPushPending}
                </Button>
              </>
            ) : null}
            <Link href="/collections" className="w-full sm:w-auto">
              <Button variant="secondary" className="w-full sm:w-auto">
                Aging
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        }
      />

      {qbConnected ? (
        <div className="mb-4 rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-sm text-[var(--ink)]">
          <p className="font-medium">
            {text.admin.invoicesQbBanner(qbEnv, qbSummary)}
          </p>
          <p className="mt-2 text-[var(--muted)]">{text.admin.invoicesTwoWayHint}</p>
          <p className="mt-1 text-[var(--muted)]">{text.admin.invoicesQbPayPath}</p>
        </div>
      ) : qbStatus.data?.ready ? (
        <div className="mb-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--muted)]">
          {text.admin.quickBooksConnectInSettings}
        </div>
      ) : null}

      {qbMsg ? (
        <p className="mb-4 text-sm text-[var(--success)]">{qbMsg}</p>
      ) : null}
      {qbErr ? (
        <p className="mb-4 text-sm text-[var(--danger)]">{qbErr}</p>
      ) : null}

      {isPending && !data ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-11 w-full max-w-md" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          <Stagger className="mb-6 grid gap-3 sm:grid-cols-3">
            <StaggerItem>
              <SummaryTile
                label="ACH debit"
                value={formatCurrency(summary.achDue)}
                meta={`${summary.achCount} open`}
                hint="Auto-pull when due"
                active={method === "ach_debit"}
                onClick={() =>
                  setMethod((m) => (m === "ach_debit" ? "all" : "ach_debit"))
                }
              />
            </StaggerItem>
            <StaggerItem>
              <SummaryTile
                label="Send invoice"
                value={formatCurrency(summary.invoiceDue)}
                meta={`${summary.invoiceCount} open`}
                hint="No ACH on file"
                active={method === "send_invoice"}
                onClick={() =>
                  setMethod((m) =>
                    m === "send_invoice" ? "all" : "send_invoice",
                  )
                }
              />
            </StaggerItem>
            <StaggerItem>
              <SummaryTile
                label="Overdue"
                value={formatCurrency(summary.overdueDue)}
                meta={`${summary.overdueCount} account${summary.overdueCount === 1 ? "" : "s"}`}
                hint="Failed pull or unpaid"
                danger
                active={status === "overdue"}
                onClick={() => {
                  setStatus((s) => (s === "overdue" ? "all" : "overdue"));
                  setMethod("all");
                }}
              />
            </StaggerItem>
          </Stagger>

          <InvoicesFilterCard
            search={search}
            onSearch={setSearch}
            method={method}
            onMethod={setMethod}
            status={status}
            onStatus={setStatus}
            sort={sort}
            onSort={setSort}
            shown={rows.length}
            canClear={canClear}
            onClear={clearFilters}
          />

          {rows.length === 0 ? (
            <Card interactive={false} className="p-12 text-center">
              <p className="font-medium text-[var(--ink)]">No matching charges</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Try another collection method, status, or search term.
              </p>
              {canClear ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4"
                  onClick={clearFilters}
                >
                  {text.admin.invoicesClearFilters}
                </Button>
              ) : null}
            </Card>
          ) : (
            <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
              <Stagger className="grid gap-3 p-4 lg:hidden">
                {paging.slice.map((invoice) => (
                  <StaggerItem key={invoice.id}>
                    <InvoiceMobileCard
                      invoice={invoice}
                      yardId={invoice.propertyId}
                      yards={properties}
                      onEdit={() => setEditInvoice(invoice)}
                    />
                  </StaggerItem>
                ))}
              </Stagger>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                      <th className="px-4 py-3 font-semibold sm:px-5">
                        Customer
                      </th>
                      <th className="px-3 py-3 font-semibold">Yard</th>
                      <th className="px-3 py-3 font-semibold">Collection</th>
                      <th className="px-3 py-3 font-semibold">Due</th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Amount
                      </th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Status
                      </th>
                      <th className="px-3 py-3 text-right font-semibold">
                        {text.admin.invoicesColActions}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paging.slice.map((invoice) => (
                      <tr
                        key={invoice.id}
                        className="border-b border-[var(--border)] transition hover:bg-[var(--surface-muted)]/50 last:border-b-0"
                      >
                        <td className="max-w-[14rem] px-4 py-3.5 sm:px-5">
                          <InvoiceIdentity invoice={invoice} />
                        </td>
                        <td className="min-w-0 px-3 py-3.5 text-sm text-[var(--ink)]">
                          <YardCell
                            propertyId={invoice.propertyId}
                            yards={properties}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm text-[var(--muted)]">
                          {methodShort(invoice.collectionMethod)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm tabular-nums text-[var(--muted)]">
                          {formatDate(invoice.dueDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right text-sm font-semibold tabular-nums">
                          {formatCurrency(invoice.amount)}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex justify-end">
                            <Badge tone={statusTone[invoice.status]}>
                              {invoice.status}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => setEditInvoice(invoice)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {text.admin.invoiceEdit}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ListPagination
                page={paging.page}
                totalPages={paging.totalPages}
                from={paging.from}
                to={paging.to}
                total={paging.total}
                onPage={paging.setPage}
              />
            </div>
          )}
        </>
      )}
    </PageTransition>
  );
}

function SummaryTile({
  label,
  value,
  meta,
  hint,
  danger,
  active,
  onClick,
}: {
  label: string;
  value: string;
  meta: string;
  hint: string;
  danger?: boolean;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-2xl border bg-[var(--surface)] p-4 text-left transition",
        active
          ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/20"
          : "border-[var(--border)] hover:border-[var(--accent)]/50",
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
        {label}
      </p>
      <p
        className={cn(
          "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
          danger && "text-[var(--danger)]",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-sm text-[var(--muted)]">
        <span className="text-[var(--ink)]">{meta}</span>
        <span className="mx-1.5 text-[var(--border)]">·</span>
        {hint}
      </p>
    </button>
  );
}

function InvoiceIdentity({ invoice }: { invoice: Invoice }) {
  const number = invoice.number ?? invoice.id;
  return (
    <div className="min-w-0">
      <p className="truncate font-medium text-[var(--ink)]">
        {invoice.customerName ?? "—"}
      </p>
      <p className="truncate text-xs text-[var(--muted)]">{number}</p>
      {invoice.quickbooksId ? (
        <span className="mt-0.5 block text-[10px] font-normal text-[var(--muted)]">
          {text.admin.invoicesFromQuickBooks}
        </span>
      ) : null}
    </div>
  );
}

function InvoiceMobileCard({
  invoice,
  yardId,
  yards,
  onEdit,
}: {
  invoice: Invoice;
  yardId?: string;
  yards: { id: string; name: string; fullName?: string; address?: string; city?: string }[];
  onEdit: () => void;
}) {
  return (
    <Card interactive={false}>
      <CardBody className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <InvoiceIdentity invoice={invoice} />
            <div className="mt-1">
              <YardCell propertyId={yardId} yards={yards} />
            </div>
          </div>
          <Badge tone={statusTone[invoice.status]}>{invoice.status}</Badge>
        </div>
        <div className="flex items-end justify-between gap-3 border-t border-[var(--border)] pt-3">
          <div>
            <p className="text-xs text-[var(--muted)]">
              {methodShort(invoice.collectionMethod)}
            </p>
            <p className="mt-0.5 text-sm text-[var(--muted)]">
              Due {formatDate(invoice.dueDate)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-lg font-semibold tabular-nums">
              {formatCurrency(invoice.amount)}
            </p>
            <Button type="button" size="sm" variant="secondary" onClick={onEdit}>
              {text.admin.invoiceEdit}
            </Button>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
