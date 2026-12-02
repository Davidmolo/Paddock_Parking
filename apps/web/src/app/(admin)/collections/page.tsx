"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import {
  endpoints,
  type AgingBucketKey,
  type CollectionAccount,
  type CollectionStage,
  type CollectionsData,
} from "@/lib/api";
import { propertyParam, queryKeys } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/ui/motion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePagination } from "@/hooks/use-pagination";
import { ListPagination } from "@/components/ui/list-pagination";
import { YardCell } from "@/components/yard-name-block";
import { text } from "@/constants/text";
import { propertyShortName } from "@/lib/property-display";
import { cn, formatCurrency } from "@/lib/utils";
import { Card, CardBody } from "@/components/ui/card";

const BUCKET_HINT: Record<AgingBucketKey, string> = {
  current: "Not late yet — due today or in the future",
  "1_15": "1–15 days past due",
  "16_30": "16–30 days past due",
  "31_60": "31–60 days past due",
  "60_plus": "More than 60 days past due",
};

const AGING_BUCKETS = (Object.keys(BUCKET_HINT) as AgingBucketKey[]).map((key) => ({
  key,
  label: BUCKET_HINT[key],
}));

function formatDueDate(iso: string) {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatAsOf(iso: string) {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function CollectionsPage() {
  const { propertyId, properties } = useApp();
  const queryClient = useQueryClient();
  const [selectedYard, setSelectedYard] = useState<string | "all">("all");
  const [flash, setFlash] = useState("");
  const [editingNotes, setEditingNotes] = useState<string | null>(null);

  const cacheProperty =
    selectedYard !== "all" ? selectedYard : propertyId;

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.collections(cacheProperty),
    queryFn: () =>
      endpoints.collections({
        propertyId: propertyParam(cacheProperty),
      }),
  });

  /** David: Invoices parent → Collections child (FMS). On-time stays on Invoices. */
  const view = useMemo(() => {
    if (!data) return null;
    const pastDue = data.accounts.filter((a) => a.daysOverdue > 0);
    const sections = data.sections
      .filter((s) => s.key !== "current")
      .map((s) => {
        const accounts = s.accounts.filter((a) => a.daysOverdue > 0);
        return {
          ...s,
          accounts,
          balance: accounts.reduce((sum, a) => sum + a.balance, 0),
        };
      });
    const openBalance = pastDue.reduce((s, a) => s + a.balance, 0);
    return {
      ...data,
      sections,
      accounts: pastDue,
      totals: {
        ...data.totals,
        openBalance,
        accounts: pastDue.length,
        atRisk: pastDue
          .filter((a) => a.daysOverdue > 60)
          .reduce((s, a) => s + a.balance, 0),
      },
      yards: data.yards.map((y) => {
        const yardPast = pastDue.filter((a) => a.propertyId === y.propertyId);
        return {
          ...y,
          balance: yardPast.reduce((s, a) => s + a.balance, 0),
          invoiceCount: yardPast.reduce((s, a) => s + a.invoiceCount, 0),
        };
      }),
    };
  }, [data]);

  const pageSize = text.admin.archivedListPageSize;
  const agingRows = view?.accounts ?? [];
  const agingPaging = usePagination(agingRows, pageSize);
  const useFlatAging = agingPaging.total > pageSize;
  const pastDueSections =
    view?.sections.filter((section) => section.accounts.length > 0) ?? [];

  useEffect(() => {
    setSelectedYard("all");
  }, [propertyId]);

  const dueSoon = useMemo(() => {
    if (!data) return [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    return data.accounts.filter((account) => {
      if (account.balance <= 0 || account.daysOverdue > 0) return false;
      const due = new Date(`${account.dueDate}T12:00:00`);
      if (Number.isNaN(due.getTime())) return false;
      const days = Math.round((due.getTime() - today.getTime()) / 86400000);
      return days >= 0 && days <= 7;
    });
  }, [data]);

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["collections"] });
  }

  const patch = useMutation({
    mutationFn: (args: {
      id: string;
      body: {
        stage?: CollectionStage;
        nextAction?: string;
        logCall?: boolean;
        logEmail?: boolean;
      };
    }) => endpoints.patchCollection(args.id, args.body),
    onSuccess: (updated) => {
      queryClient.setQueryData<CollectionsData>(
        queryKeys.collections(cacheProperty),
        (current) => {
          if (!current) return current;
          const swap = (account: CollectionAccount) =>
            account.id === updated.id ? { ...account, ...updated } : account;
          return {
            ...current,
            accounts: current.accounts.map(swap),
            sections: current.sections.map((section) => ({
              ...section,
              accounts: section.accounts.map(swap),
            })),
          };
        },
      );
    },
  });

  const sendEmails = useMutation({
    mutationFn: () =>
      endpoints.sendCollectionEmailsDue(propertyParam(cacheProperty)),
    onSuccess: (res) => {
      setFlash(
        res.sent === 0
          ? "No accounts waiting on first email."
          : `Logged email on ${res.sent} account${res.sent === 1 ? "" : "s"} → Communicated.`,
      );
      invalidate();
    },
  });

  const yardOptions = useMemo(() => {
    if (!view) return [];
    return [
      {
        id: "all" as const,
        name: "All yards",
        balance: view.yards.reduce((s, y) => s + y.balance, 0),
        count: view.totals.accounts,
      },
      ...view.yards.map((y) => ({
        id: y.propertyId,
        name: propertyShortName(y.propertyId, y.name),
        balance: y.balance,
        count: y.invoiceCount,
      })),
    ];
  }, [view, properties]);

  return (
    <PageTransition>
      <PageHeader
        title="Aging"
        subtitle="Past due — QuickBooks-style aging (1–15 / 16–30 / 31–60 / 60+). On-time billing stays under Financials → Invoice."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/invoices">
              <Button variant="secondary" size="sm">
                Invoice
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              disabled={sendEmails.isPending}
              onClick={() => {
                setFlash("");
                sendEmails.mutate();
              }}
            >
              {sendEmails.isPending ? "Sending…" : "Send emails due"}
            </Button>
            <Button
              size="sm"
              disabled={isFetching}
              onClick={() => {
                setFlash("");
                void refetch();
              }}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
              />
              {isFetching ? "Refreshing…" : "Refresh"}
            </Button>
          </div>
        }
      />

      {flash && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {flash}
        </p>
      )}

      {isPending && !view ? (
        <div className="space-y-3">
          <Skeleton className="h-11 w-full max-w-2xl" />
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-8 text-center">
          <p className="font-semibold text-rose-900">Could not load collections</p>
          <p className="mt-1 text-sm text-rose-800">
            {error instanceof Error ? error.message : "API error"}
          </p>
          <Button className="mt-4" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : view ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 lg:flex lg:flex-wrap">
            {yardOptions.map((yard) => (
              <button
                key={yard.id}
                type="button"
                onClick={() => setSelectedYard(yard.id)}
                className={cn(
                  "flex min-w-0 flex-col gap-0.5 rounded-xl border px-3 py-2.5 text-left text-sm transition lg:min-w-[7.5rem]",
                  selectedYard === yard.id
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]",
                )}
              >
                <span
                  className={cn(
                    "truncate font-semibold",
                    selectedYard === yard.id ? "text-white" : "text-[var(--ink)]",
                  )}
                >
                  {yard.name}
                </span>
                <span
                  className={cn(
                    "text-[11px] tabular-nums",
                    selectedYard === yard.id
                      ? "text-white/75"
                      : "text-[var(--muted)]",
                  )}
                >
                  {formatCurrency(yard.balance)}
                  {yard.count > 0 ? ` · ${yard.count}` : ""}
                </span>
              </button>
            ))}
          </div>

          {view.totals.accounts === 0 && dueSoon.length === 0 ? (
            <p className="mb-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-center text-sm text-[var(--muted)]">
              No past-due accounts for this yard. Choose{" "}
              <span className="font-medium text-[var(--ink)]">All yards</span> or
              another yard below. On-time balances stay under Invoice.
            </p>
          ) : null}

          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <SummaryStat
              label="Past-due balance"
              value={formatCurrency(view.totals.openBalance)}
            />
            <SummaryStat
              label="Accounts"
              value={String(view.totals.accounts)}
            />
            <SummaryStat
              label="Past 60 days"
              value={formatCurrency(view.totals.atRisk)}
              danger={view.totals.atRisk > 0}
            />
          </div>

          <div className="mb-4 overflow-hidden rounded-2xl border border-amber-200 bg-[var(--surface)] shadow-[var(--shadow-card)]">
            <div className="border-b border-amber-200 px-4 py-4 sm:px-5">
              <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                {text.admin.dueSoon}
              </h2>
            </div>
            {dueSoon.length === 0 ? (
              <p className="px-4 py-4 text-sm text-[var(--muted)] sm:px-5">
                {text.admin.dueSoonEmpty}
              </p>
            ) : (
              <ul>
                {dueSoon.map((account) => (
                  <li
                    key={account.id}
                    className="grid gap-2 border-b border-[var(--border)] px-4 py-3 text-sm last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-center sm:gap-3 sm:px-5"
                  >
                    <span className="min-w-0 truncate font-medium text-[var(--ink)]">
                      {account.customerName}
                    </span>
                    <span className="text-[var(--muted)]">
                      {account.propertyId
                        ? propertyShortName(
                            account.propertyId,
                            account.propertyName ?? "",
                          )
                        : "—"}
                    </span>
                    <span className="text-[var(--muted)] sm:text-right">
                      Due {formatDueDate(account.dueDate)}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--ink)] sm:text-right">
                      {formatCurrency(account.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] px-4 py-4 sm:px-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                  A/R aging · collections
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                  Past due by days overdue
                </h2>
              </div>
              <p className="max-w-full text-xs leading-relaxed text-[var(--muted)]">
                As of {formatAsOf(view.asOf)} · {view.intervalLabel} · Through{" "}
                {view.throughLabel}
              </p>
            </div>

            {view.totals.accounts === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-[var(--muted)] sm:px-5">
                No past-due rows for this yard. Tap{" "}
                <span className="font-medium text-[var(--ink)]">All yards</span>{" "}
                above to return to every property, or check upcoming due dates in
                the amber card.
              </p>
            ) : null}

            {view.totals.accounts > 0 && useFlatAging ? (
              <div className="grid gap-3 p-4 lg:hidden">
                {agingPaging.slice.map((account) => (
                  <AgingMobileCard
                    key={account.id}
                    account={account}
                    properties={properties}
                    editingNotes={editingNotes}
                    setEditingNotes={setEditingNotes}
                    onNotes={(id, nextAction) => {
                      patch.mutate({ id, body: { nextAction } });
                      setEditingNotes(null);
                    }}
                  />
                ))}
              </div>
            ) : view.totals.accounts > 0 ? (
              <div className="grid gap-3 p-4 lg:hidden">
                {pastDueSections.flatMap((section) =>
                  section.accounts.map((account) => (
                    <AgingMobileCard
                      key={account.id}
                      account={account}
                      properties={properties}
                      bucketLabel={section.label}
                      editingNotes={editingNotes}
                      setEditingNotes={setEditingNotes}
                      onNotes={(id, nextAction) => {
                        patch.mutate({ id, body: { nextAction } });
                        setEditingNotes(null);
                      }}
                    />
                  )),
                )}
              </div>
            ) : null}

            {view.totals.accounts > 0 ? (
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
                    <th className="px-4 py-3 font-semibold sm:px-5">Name</th>
                    <th className="px-3 py-3 font-semibold">Yard</th>
                    <th className="px-3 py-3 font-semibold">Due date</th>
                    <th className="px-3 py-3 text-right font-semibold">Aging</th>
                    <th className="px-3 py-3 text-right font-semibold">
                      Open balance
                    </th>
                    <th className="px-3 py-3 font-semibold">{text.admin.agingQbSent}</th>
                    <th className="px-3 py-3 font-semibold">{text.admin.agingQbOpened}</th>
                    <th className="px-3 py-3 font-semibold">{text.admin.agingStaffLog}</th>
                  </tr>
                </thead>
                <tbody>
                  {useFlatAging
                    ? agingPaging.slice.map((account) => (
                        <AgingAccountRow
                          key={account.id}
                          account={account}
                          properties={properties}
                          editingNotes={editingNotes}
                          setEditingNotes={setEditingNotes}
                          onNotes={(id, nextAction) => {
                            patch.mutate({ id, body: { nextAction } });
                            setEditingNotes(null);
                          }}
                        />
                      ))
                    : pastDueSections.map((section) => (
                        <AgingSection
                          key={section.key}
                          bucketKey={section.key}
                          label={section.label}
                          totalLabel={section.totalLabel}
                          balance={section.balance}
                          accounts={section.accounts}
                          properties={properties}
                          editingNotes={editingNotes}
                          setEditingNotes={setEditingNotes}
                          onNotes={(id, nextAction) => {
                            patch.mutate({ id, body: { nextAction } });
                            setEditingNotes(null);
                          }}
                        />
                      ))}
                  <tr className="border-t-2 border-[var(--border)] bg-[var(--surface-muted)] font-semibold">
                    <td colSpan={4} className="px-4 py-3.5 sm:px-5">
                      TOTAL
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums">
                      {formatCurrency(view.totals.openBalance)}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tbody>
              </table>
            </div>
            ) : null}
            {view.totals.accounts > 0 && useFlatAging ? (
              <ListPagination
                page={agingPaging.page}
                totalPages={agingPaging.totalPages}
                from={agingPaging.from}
                to={agingPaging.to}
                total={agingPaging.total}
                onPage={agingPaging.setPage}
              />
            ) : null}
          </div>

          <p className="mt-3 max-w-3xl text-xs leading-relaxed text-[var(--muted)]">
            David / FMS: scheduled &amp; current stay in Invoices; once past due
            they land here. Aging buckets match QuickBooks. QB columns show send
            and open counts; staff log called, texted, or emailed below.
          </p>
        </>
      ) : null}
    </PageTransition>
  );
}

function SummaryStat({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-card)]">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
        {label}
      </p>
      <p
        className={cn(
          "mt-1.5 text-2xl font-semibold tabular-nums tracking-tight",
          danger ? "text-rose-600" : "text-[var(--ink)]",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function AgingAccountRow({
  account,
  properties,
  editingNotes,
  setEditingNotes,
  onNotes,
}: {
  account: CollectionAccount;
  properties: { id: string; name: string; fullName?: string; address?: string; city?: string }[];
  editingNotes: string | null;
  setEditingNotes: (id: string | null) => void;
  onNotes: (id: string, notes: string) => void;
}) {
  const bucket =
    AGING_BUCKETS.find((item) => item.key === account.agingBucket)?.label ?? "—";
  return (
    <tr className="border-b border-[var(--border)] hover:bg-[var(--surface-muted)]/50">
      <td className="px-4 py-3 align-top font-medium text-[var(--ink)] sm:px-5">
        {account.customerName}
        <p className="text-[10px] font-normal text-[var(--muted)]">{bucket}</p>
      </td>
      <td className="px-3 py-3 align-top">
        <YardCell propertyId={account.propertyId} yards={properties} />
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top">
        {formatDueDate(account.dueDate)}
      </td>
      <td className="px-3 py-3 text-right align-top tabular-nums">
        {account.daysOverdue}
      </td>
      <td className="px-3 py-3 text-right align-top font-semibold tabular-nums text-[var(--ink)]">
        {formatCurrency(account.balance)}
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top text-xs tabular-nums text-[var(--muted)]">
        {account.invoiceDeliveries ?? account.emails}×
        {account.invoiceLastSent ? (
          <span className="block text-[10px]">{account.invoiceLastSent}</span>
        ) : null}
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top text-xs tabular-nums text-[var(--muted)]">
        {account.invoiceOpens ?? 0} / {account.invoiceViews ?? 0}
      </td>
      <td className="min-w-[9rem] px-3 py-3 align-top">
        {editingNotes === account.id ? (
          <input
            autoFocus
            defaultValue={account.nextAction}
            className="h-8 w-full rounded-lg border border-[var(--border)] px-2 text-xs outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
            placeholder="Called, texted, emailed…"
            onBlur={(e) => onNotes(account.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onNotes(account.id, (e.target as HTMLInputElement).value);
              }
              if (e.key === "Escape") setEditingNotes(null);
            }}
          />
        ) : (
          <button
            type="button"
            className="max-w-[14rem] truncate text-left text-xs text-[var(--muted)] hover:text-[var(--accent-ink)]"
            title={text.admin.agingStaffLog}
            onClick={() => setEditingNotes(account.id)}
          >
            {account.nextAction || "Add note…"}
          </button>
        )}
      </td>
    </tr>
  );
}

function AgingSection({
  bucketKey,
  label,
  totalLabel,
  balance,
  accounts,
  properties,
  editingNotes,
  setEditingNotes,
  onNotes,
}: {
  bucketKey: AgingBucketKey;
  label: string;
  totalLabel: string;
  balance: number;
  accounts: CollectionAccount[];
  properties: { id: string; name: string; fullName?: string; address?: string; city?: string }[];
  editingNotes: string | null;
  setEditingNotes: (id: string | null) => void;
  onNotes: (id: string, notes: string) => void;
}) {
  return (
    <>
      <tr className="border-y border-[var(--border)] bg-[var(--accent-soft)]">
        <td colSpan={8} className="px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="font-semibold text-[var(--ink)]">
              {label}
            </span>
            <span className="text-xs text-[var(--muted)]">
              {BUCKET_HINT[bucketKey]}
              {accounts.length === 0 ? " · none" : ""}
            </span>
          </div>
        </td>
      </tr>
      {accounts.map((account) => (
        <AgingAccountRow
          key={account.id}
          account={account}
          properties={properties}
          editingNotes={editingNotes}
          setEditingNotes={setEditingNotes}
          onNotes={onNotes}
        />
      ))}
      <tr className="bg-[var(--surface-muted)]/80 text-sm font-semibold">
        <td colSpan={4} className="px-4 py-2.5 text-[var(--muted)] sm:px-5">
          {totalLabel}
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-[var(--ink)]">
          {formatCurrency(balance)}
        </td>
        <td colSpan={3} />
      </tr>
    </>
  );
}

function AgingMobileCard({
  account,
  properties,
  bucketLabel,
  editingNotes,
  setEditingNotes,
  onNotes,
}: {
  account: CollectionAccount;
  properties: { id: string; name: string; fullName?: string; address?: string; city?: string }[];
  bucketLabel?: string;
  editingNotes: string | null;
  setEditingNotes: (id: string | null) => void;
  onNotes: (id: string, notes: string) => void;
}) {
  const bucket =
    bucketLabel ??
    AGING_BUCKETS.find((item) => item.key === account.agingBucket)?.label ??
    "—";

  return (
    <Card interactive={false}>
      <CardBody className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--ink)]">
              {account.customerName}
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">{bucket} days</p>
          </div>
          <span className="shrink-0 text-lg font-semibold tabular-nums">
            {formatCurrency(account.balance)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs text-[var(--muted)] min-[400px]:grid-cols-4">
          <div>
            <p className="text-[10px] uppercase tracking-wide">Yard</p>
            <YardCell propertyId={account.propertyId} yards={properties} />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide">Due</p>
            <p className="mt-0.5 text-[var(--ink)]">
              {formatDueDate(account.dueDate)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide">Aging</p>
            <p className="mt-0.5 tabular-nums text-[var(--ink)]">
              {account.daysOverdue}d
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide">QB</p>
            <p className="mt-0.5 tabular-nums">
              {account.invoiceDeliveries ?? account.emails}× sent ·{" "}
              {account.invoiceOpens ?? 0} opened
            </p>
          </div>
        </div>
        <div className="border-t border-[var(--border)] pt-3">
          <p className="mb-1 text-[10px] uppercase tracking-wide text-[var(--muted)]">
            {text.admin.agingStaffLog}
          </p>
          {editingNotes === account.id ? (
            <input
              autoFocus
              defaultValue={account.nextAction}
              className="h-9 w-full rounded-lg border border-[var(--border)] px-2 text-sm outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
              placeholder="Called, texted, emailed…"
              onBlur={(e) => onNotes(account.id, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  onNotes(account.id, (e.target as HTMLInputElement).value);
                }
                if (e.key === "Escape") setEditingNotes(null);
              }}
            />
          ) : (
            <button
              type="button"
              className="w-full truncate text-left text-sm text-[var(--muted)] hover:text-[var(--accent-ink)]"
              onClick={() => setEditingNotes(account.id)}
            >
              {account.nextAction || "Add note…"}
            </button>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
