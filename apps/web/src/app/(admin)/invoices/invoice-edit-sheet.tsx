"use client";

import {
  memo,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMutation } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { endpoints, type Invoice } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { formatCurrency } from "@/lib/utils";
import { text } from "@/constants/text";
import type { InvoiceEditLine, InvoiceEditTarget } from "./types";

type Props = {
  invoice: InvoiceEditTarget | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
};

const STATUS_OPTIONS: { value: Invoice["status"]; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "partial", label: "Partial" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

const LINE_TYPE_OPTIONS = [
  { value: "parking", label: text.admin.invoiceLineParking },
  { value: "utilities", label: text.admin.invoiceLineUtilities },
  { value: "deposit", label: text.admin.invoiceLineDeposit },
  { value: "other", label: text.admin.invoiceLineOther },
];

function defaultLines(invoice: InvoiceEditTarget): InvoiceEditLine[] {
  if (invoice.lines?.length) {
    return invoice.lines.map((line) => ({
      description: line.description,
      quantity: String(line.quantity ?? 1),
      rate: String(line.rate ?? line.amount),
      itemType: line.itemType || "other",
    }));
  }
  return [
    {
      description: text.admin.invoiceLineDefaultDesc,
      quantity: "1",
      rate: String(invoice.amount ?? 0),
      itemType: "parking",
    },
  ];
}

export const InvoiceEditSheet = memo(function InvoiceEditSheet({
  invoice,
  onClose,
  onSaved,
  onError,
}: Props) {
  const [status, setStatus] = useState<Invoice["status"]>("open");
  const [issuedAt, setIssuedAt] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [balance, setBalance] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<InvoiceEditLine[]>([]);

  useEffect(() => {
    if (!invoice) return;
    setStatus(invoice.status);
    setIssuedAt(invoice.issuedAt?.slice(0, 10) ?? "");
    setDueDate(invoice.dueDate?.slice(0, 10) ?? "");
    setBalance(
      String(
        invoice.balance != null ? invoice.balance : (invoice.amount ?? 0),
      ),
    );
    setNotes(invoice.notes ?? "");
    setLines(defaultLines(invoice));
  }, [invoice]);

  const lineTotal = useMemo(
    () =>
      Math.round(
        lines.reduce((sum, line) => {
          const qty = Number(line.quantity) || 0;
          const rate = Number(line.rate) || 0;
          return sum + qty * rate;
        }, 0) * 100,
      ) / 100,
    [lines],
  );

  const save = useMutation({
    mutationFn: () => {
      if (!invoice) throw new Error("No invoice");
      const payload = lines
        .filter((line) => line.description.trim())
        .map((line) => {
          const quantity = Number(line.quantity) || 1;
          const rate = Number(line.rate) || 0;
          return {
            description: line.description.trim(),
            quantity,
            rate,
            amount: Math.round(quantity * rate * 100) / 100,
            itemType: line.itemType || "other",
          };
        });
      if (!payload.length) {
        throw new Error(text.admin.invoiceEditNeedLine);
      }
      return endpoints.patchInvoice(invoice.id, {
        status,
        issuedAt: issuedAt || undefined,
        dueDate: dueDate || undefined,
        balance: balance === "" ? undefined : Number(balance),
        amount: lineTotal,
        notes: notes.trim() || undefined,
        lines: payload,
      });
    },
    onSuccess: (result) => {
      onSaved(result.hint || text.admin.invoiceEditSaved);
      onClose();
    },
    onError: (err: unknown) => {
      onError(
        err instanceof Error ? err.message : text.admin.invoiceEditFailed,
      );
    },
  });

  if (!invoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30 fade-in"
      role="presentation"
      onClick={() => {
        if (!save.isPending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-edit-title"
        className="flex h-full w-full max-w-xl flex-col bg-[var(--surface)] shadow-2xl drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
              {text.admin.invoiceEditKicker}
            </p>
            <h2 id="invoice-edit-title" className="truncate text-lg font-semibold text-[var(--ink)]">
              {text.admin.invoiceEditTitle(invoice.number ?? invoice.id)}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {invoice.customerName}
              {invoice.quickbooksId ? ` · ${text.admin.invoicesFromQuickBooks}` : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={save.isPending}
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--muted)]">
            {invoice.quickbooksId
              ? text.admin.invoiceEditHintLinked
              : text.admin.invoiceEditHintLocal}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={text.admin.invoiceEditStatus}>
              <SelectMenu
                ariaLabel={text.admin.invoiceEditStatus}
                value={status}
                onChange={(value) => setStatus(value as Invoice["status"])}
                options={STATUS_OPTIONS}
              />
            </Field>
            <Field label={text.admin.invoiceEditIssued}>
              <Input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
              />
            </Field>
            <Field label={text.admin.invoiceEditDue}>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </Field>
            <Field
              label={text.admin.invoiceEditBalance}
              hint={text.admin.invoiceEditBalanceHint}
            >
              <Input
                inputMode="decimal"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
              />
            </Field>
            <Field label={text.admin.invoiceEditNotes} className="sm:col-span-2">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={text.admin.invoiceEditNotesPlaceholder}
              />
            </Field>
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {text.admin.invoiceEditLinesTitle}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    {
                      description: "",
                      quantity: "1",
                      rate: "",
                      itemType: "parking",
                    },
                  ])
                }
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                {text.admin.invoiceEditAddLine}
              </Button>
            </div>

            <div className="space-y-3">
              {lines.map((line, index) => {
                const qty = Number(line.quantity) || 0;
                const rate = Number(line.rate) || 0;
                const amount = Math.round(qty * rate * 100) / 100;
                return (
                  <div
                    key={`edit-line-${index}`}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label={text.admin.invoiceEditLineDesc}
                        className="sm:col-span-2"
                      >
                        <Input
                          value={line.description}
                          onChange={(e) =>
                            setLines((prev) => {
                              const next = [...prev];
                              next[index] = {
                                ...next[index],
                                description: e.target.value,
                              };
                              return next;
                            })
                          }
                          placeholder={text.admin.invoiceEditLineDescPlaceholder}
                        />
                      </Field>
                      <Field label={text.admin.invoiceEditLineType}>
                        <SelectMenu
                          ariaLabel={text.admin.invoiceEditLineType}
                          value={line.itemType}
                          onChange={(value) =>
                            setLines((prev) => {
                              const next = [...prev];
                              next[index] = { ...next[index], itemType: value };
                              return next;
                            })
                          }
                          options={LINE_TYPE_OPTIONS}
                        />
                      </Field>
                      <Field label={text.admin.invoiceEditLineQty}>
                        <Input
                          inputMode="decimal"
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) => {
                              const next = [...prev];
                              next[index] = {
                                ...next[index],
                                quantity: e.target.value,
                              };
                              return next;
                            })
                          }
                        />
                      </Field>
                      <Field label={text.admin.invoiceEditLineRate}>
                        <Input
                          inputMode="decimal"
                          value={line.rate}
                          onChange={(e) =>
                            setLines((prev) => {
                              const next = [...prev];
                              next[index] = {
                                ...next[index],
                                rate: e.target.value,
                              };
                              return next;
                            })
                          }
                        />
                      </Field>
                      <div className="flex items-end justify-between gap-2 sm:col-span-2">
                        <p className="text-sm text-[var(--muted)]">
                          {text.admin.invoiceEditLineAmount}{" "}
                          <span className="font-semibold text-[var(--ink)]">
                            {formatCurrency(amount)}
                          </span>
                        </p>
                        {lines.length > 1 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setLines((prev) =>
                                prev.filter((_, i) => i !== index),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] p-5">
          <p className="text-sm font-semibold text-[var(--ink)]">
            {text.admin.invoiceEditLineTotal}{" "}
            <span className="tabular-nums">{formatCurrency(lineTotal)}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={save.isPending}
              onClick={onClose}
            >
              {text.common.close}
            </Button>
            <Button
              type="button"
              disabled={save.isPending}
              onClick={() => save.mutate()}
            >
              <Pencil className="h-4 w-4" />
              {save.isPending
                ? text.admin.invoiceEditSaving
                : text.admin.invoiceEditSave}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
});

function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={className}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-[var(--muted)]">{hint}</span>
      ) : null}
    </label>
  );
}