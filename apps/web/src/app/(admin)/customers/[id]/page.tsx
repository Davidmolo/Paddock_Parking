"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileText, ShieldCheck, CreditCard } from "lucide-react";
import { ApiError, endpoints, type CustomerDetail, type LeaseStage } from "@/lib/api";
import { LEASE_STAGES } from "@/lib/lease-stages";
import { useApp } from "@/components/app-provider";
import { queryKeys } from "@/lib/prefetch";
import { usePagination } from "@/hooks/use-pagination";
import { ListPagination } from "@/components/ui/list-pagination";
import { YardCell } from "@/components/yard-name-block";
import { PageHeader } from "@/components/page-header";
import { PageTransition, Stagger, StaggerItem } from "@/components/ui/motion";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingRow, bookingTone } from "@/components/bookings/booking-row";
import { text } from "@/constants/text";
import { formatStreetCity, propertyShortName } from "@/lib/property-display";
import { formatCurrency } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001";

const paymentTone = {
  current: "success",
  past_due: "danger",
  notice: "warning",
} as const;

const invoiceTone = {
  paid: "success",
  open: "info",
  overdue: "danger",
  partial: "warning",
} as const;

function paidLabel(status: "current" | "past_due" | "notice", balance: number) {
  if (status === "past_due") return "Past due";
  if (status === "notice") return "On notice";
  if (balance <= 0) return "Paid / current";
  return "Current (balance open)";
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const queryClient = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: queryKeys.customer(id),
    queryFn: () => endpoints.customer(id),
  });

  const { data: allBookings } = useQuery({
    queryKey: ["bookings", "customer", id],
    queryFn: () => endpoints.bookings(),
  });

  const { data: plateQueue } = useQuery({
    queryKey: ["compliance-queue"],
    queryFn: () => endpoints.complianceQueue(),
  });

  const { properties } = useApp();
  const invoicePaging = usePagination(data?.invoices ?? []);
  const paymentPaging = usePagination(data?.payments ?? []);

  const requiredEntity =
    data?.certificate.requiredAdditionalInsured ||
    data?.property?.legalEntityName ||
    "";

  const [carrier, setCarrier] = useState("");
  const [policyNumber, setPolicyNumber] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [additionalInsured, setAdditionalInsured] = useState("");
  const [coiNotes, setCoiNotes] = useState("");
  const [coiMsg, setCoiMsg] = useState("");
  const [coiError, setCoiError] = useState("");
  const [uploadMsg, setUploadMsg] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [coiUploading, setCoiUploading] = useState(false);
  const [leaseStage, setLeaseStage] = useState<LeaseStage>("not_contacted");
  const [notifyMsg, setNotifyMsg] = useState("");
  const [notifyError, setNotifyError] = useState("");
  const [billMsg, setBillMsg] = useState("");
  const [billError, setBillError] = useState("");
  const [power, setPower] = useState(false);
  const [water, setWater] = useState(false);
  const [utilityRate, setUtilityRate] = useState("");
  const leaseFileRef = useRef<HTMLInputElement>(null);
  const leaseYard = useRef("");
  const coiFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data) return;
    setCarrier(data.certificate.carrier ?? "");
    setPolicyNumber(data.certificate.policyNumber ?? "");
    setEffectiveDate(data.certificate.effectiveDate ?? "");
    setExpirationDate(data.certificate.expirationDate ?? "");
    setAdditionalInsured(
      data.certificate.additionalInsuredName ||
        data.certificate.requiredAdditionalInsured ||
        "",
    );
    setCoiNotes(data.certificate.notes ?? "");
    setLeaseStage(data.lease?.stage ?? "not_contacted");
  }, [data]);

  const archiveToggle = useMutation({
    mutationFn: () =>
      data?.isActive
        ? endpoints.archiveCustomer(id)
        : endpoints.restoreCustomer(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });

  const saveCoi = useMutation({
    mutationFn: () =>
      endpoints.upsertCertificate(id, {
        carrier,
        policyNumber,
        effectiveDate,
        expirationDate,
        additionalInsuredName: additionalInsured,
        notes: coiNotes || undefined,
      }),
    onSuccess: () => {
      setCoiMsg("COI saved.");
      setCoiError("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({
        queryKey: ["notification-summary"],
      });
    },
    onError: (err) => {
      setCoiMsg("");
      setCoiError(
        err instanceof ApiError ? err.message : "Could not save COI",
      );
    },
  });

  useEffect(() => {
    if (!data) return;
    setPower(Boolean(data.usesElectricity));
    setWater(Boolean(data.usesWater));
    setUtilityRate(data.utilityRate ? String(data.utilityRate) : "");
  }, [data]);

  const utilities = useMutation({
    mutationFn: () =>
      endpoints.patchCustomerUtilities(id, {
        usesElectricity: power,
        usesWater: water,
        utilityRate: Number(utilityRate) || 0,
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.customer(id), next);
      setBillError("");
      setBillMsg(text.admin.utilitySave);
    },
    onError: (err) => {
      setBillMsg("");
      setBillError(err instanceof ApiError ? err.message : text.portal.genericError);
    },
  });

  const billing = useMutation({
    mutationFn: (body: { autoPull?: boolean; payMethod?: "card" | "ach" }) =>
      endpoints.patchCustomerBilling(id, body),
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.customer(id), next);
      setBillError("");
    },
    onError: (err) => {
      setBillError(err instanceof ApiError ? err.message : text.portal.genericError);
    },
  });

  const achAuth = useMutation({
    mutationFn: () =>
      endpoints.markCustomerAchAuth(id, { onFile: true, source: "staff" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
    },
  });

  const sendInvoices = useMutation({
    mutationFn: () => endpoints.sendCustomerInvoices(id),
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.customer(id), next);
      setBillMsg(text.admin.invoicesSent);
      setBillError("");
    },
    onError: (err) => {
      setBillMsg("");
      setBillError(err instanceof ApiError ? err.message : text.portal.genericError);
    },
  });

  const saveLeaseStage = useMutation({
    mutationFn: (stage: LeaseStage) => {
      if (!data?.lease?.id) throw new Error("No lease");
      return endpoints.patchLease(data.lease.id, { stage });
    },
    onSuccess: () => {
      setNotifyMsg("Renewal status saved. Automation will not overwrite this.");
      setNotifyError("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
      void queryClient.invalidateQueries({ queryKey: ["leases"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err) => {
      setNotifyMsg("");
      setNotifyError(
        err instanceof ApiError ? err.message : "Could not update stage",
      );
    },
  });

  const runAutoCheck = useMutation({
    mutationFn: () =>
      endpoints.generateNotifications(data?.propertyId),
    onSuccess: (res) => {
      setNotifyMsg(
        res.created > 0
          ? `Auto-check queued ${res.created} notice(s) for ops / tenant.`
          : "Auto-check ran — nothing new to queue (already notified or not due).",
      );
      setNotifyError("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
      void queryClient.invalidateQueries({ queryKey: ["leases"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({
        queryKey: ["notification-summary"],
      });
    },
    onError: (err) => {
      setNotifyMsg("");
      setNotifyError(
        err instanceof ApiError ? err.message : "Auto-check failed",
      );
    },
  });

  // Auto-run once when notice window is open (queue ops alert; stage stays manual after)
  useEffect(() => {
    if (!data?.lease?.noticeDue) return;
    void endpoints
      .generateNotifications(data.propertyId)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        void queryClient.invalidateQueries({
          queryKey: ["notification-summary"],
        });
      })
      .catch(() => undefined);
  }, [data?.lease?.id, data?.lease?.noticeDue, data?.propertyId, queryClient]);

  async function onUpload(
    file: File,
    kind: "lease" | "insurance" | "other",
    propertyId?: string,
  ) {
    setUploadMsg("");
    setUploadError("");
    if (kind === "insurance") setCoiUploading(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i++)
        binary += String.fromCharCode(bytes[i]!);
      const contentBase64 = btoa(binary);
      await endpoints.uploadDocument(id, {
        fileName: file.name,
        kind,
        contentBase64,
        propertyId,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
      setUploadMsg(`${file.name} uploaded.`);
    } catch (err) {
      setUploadError(
        err instanceof ApiError ? err.message : "Upload failed",
      );
    } finally {
      if (kind === "insurance") setCoiUploading(false);
    }
  }

  if (isPending && !data) {
    return (
      <PageTransition>
        <Skeleton className="mb-6 h-20 w-full max-w-lg" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </PageTransition>
    );
  }

  if (!data) {
    return (
      <PageTransition>
        <Card interactive={false} className="p-10 text-center">
          <p className="text-[var(--muted)]">Customer not found.</p>
          <Link href="/customers" className="mt-4 inline-block">
            <Button variant="secondary">Back to customers</Button>
          </Link>
        </Card>
      </PageTransition>
    );
  }

  const yardLeases = data.leases?.length
    ? data.leases
    : [
        {
          id: data.lease?.id ?? data.id,
          propertyId: data.propertyId,
          propertyName: data.property?.name ?? "—",
          address: data.property
            ? formatStreetCity(data.property.address, data.property.city)
            : "",
          legalEntityName: data.property?.legalEntityName ?? "",
          lotNumbers: data.lots.map((lot) => lot.number),
          monthlyRent:
            data.lease?.monthlyRent ??
            data.lots.reduce((sum, lot) => sum + lot.monthlyRate, 0),
          startDate: data.lease?.startDate ?? data.leaseStart,
          renewalDate: data.lease?.renewalDate ?? data.leaseEnd,
          notificationLeadDays: data.lease?.notificationLeadDays ?? 0,
          status: data.lease?.status ?? data.leaseStatus,
          notes: data.lease?.notes,
        },
      ];
  const lotSummary =
    yardLeases
      .map((yard) => {
        const lots = yard.lotNumbers.map((number) => `#${number}`).join(", ") || "Unassigned";
        const label =
          propertyShortName(yard.propertyId, yard.propertyName) || yard.propertyName;
        return `${label}: ${lots}`;
      })
      .join(" · ") || "Unassigned";

  return (
    <PageTransition>
      <PageHeader
        title={data.name}
        subtitle={`${data.contactName} · ${data.email} · ${data.phone}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/customers">
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" />
                All customers
              </Button>
            </Link>
            <Button
              variant="secondary"
              disabled={archiveToggle.isPending}
              onClick={() => archiveToggle.mutate()}
            >
              {data.isActive
                ? text.admin.archiveCustomer
                : text.admin.restoreCustomer}
            </Button>
            <Badge tone={paymentTone[data.paymentStatus]}>
              {data.paymentStatus.replace("_", " ")}
            </Badge>
          </div>
        }
      />
      {!data.isActive ? (
        <Card interactive={false} className="mb-4 border-amber-200 bg-amber-50/80">
          <CardBody className="py-3 text-sm text-amber-900">
            {text.admin.customerArchived}
          </CardBody>
        </Card>
      ) : null}
      <BookingRow
        viewAllHref={`/customers/${data.id}/bookings`}
        items={(allBookings ?? [])
          .filter((booking) => booking.customerId === data.id || booking.email.toLowerCase() === data.email.toLowerCase())
          .map((booking) => ({
            id: booking.id,
            href: `/customers/${data.id}/bookings/${booking.id}`,
            status: booking.decisionLabel ?? "Pending",
            tone: bookingTone(booking.decision ?? "pending"),
            title: booking.lotNumbers?.length ? booking.lotNumbers.map((number) => `#${number}`).join(", ") : booking.lotTypeLabel,
            meta: [
              propertyShortName(booking.propertyId, booking.propertyName ?? ""),
              booking.createdAt,
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
      />

      {/* Greta: one place — name, contact, monthly, paid, yard + lot, contract notify */}
      <Card interactive={false} className="mb-5">
        <CardHeader>
          <h2 className="font-semibold">At a glance</h2>
          <Badge tone={paymentTone[data.paymentStatus]}>
            {paidLabel(data.paymentStatus, data.balanceDue)}
          </Badge>
        </CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Meta label="Name" value={data.name} />
          <Meta
            label="Contact"
            value={`${data.contactName} · ${data.phone}`}
          />
          <Meta label="Email" value={data.email} />
          <Meta
            label="Monthly payment"
            value={
              yardLeases.length
                ? formatCurrency(yardLeases.reduce((sum, yard) => sum + yard.monthlyRent, 0))
                : "—"
            }
          />
          <Meta
            label="Paid?"
            value={paidLabel(data.paymentStatus, data.balanceDue)}
          />
          <Meta
            label="Balance"
            value={formatCurrency(data.balanceDue)}
          />
          <div className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
              Yard
            </dt>
            <dd className="mt-1 space-y-2">
              {yardLeases.length === 0 ? (
                <span className="text-sm font-semibold text-[var(--ink)]">—</span>
              ) : (
                yardLeases.map((yard) => (
                  <YardCell
                    key={yard.propertyId}
                    propertyId={yard.propertyId}
                    yards={properties}
                    showAddress
                  />
                ))
              )}
            </dd>
          </div>
          <Meta label="Lot number(s)" value={lotSummary} />
          <Meta
            label="Contract"
            value={
              data.contractType === "fixed"
                ? `Fixed${data.lease?.termMonths ? ` · ${data.lease.termMonths} mo` : ""}${data.lease?.endDate || data.leaseEnd ? ` · ends ${data.lease?.endDate ?? data.leaseEnd}` : ""}`
                : "Month to month (runs until ended)"
            }
          />
          <Meta label="Added" value={data.createdAt ?? "—"} />
          <Meta
            label="Notify-by (renewal)"
            value={
              data.lease?.notifyByDate
                ? `${data.lease.notifyByDate}${data.lease.noticeDue ? " · DUE NOW" : ""}`
                : data.lease?.renewalDate
                  ? `Lead ${data.lease.notificationLeadDays}d before ${data.lease.renewalDate}`
                  : "No renewal date set"
            }
          />
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              href="/lots"
              className="inline-flex text-sm font-medium text-[var(--accent-ink)] hover:underline"
            >
              Open yard map →
            </Link>
          </div>
        </CardBody>
      </Card>

      <Card interactive={false} className="mb-5">
        <CardHeader>
          <h2 className="font-semibold">{text.admin.autopull}</h2>
          <Badge tone={data.autoPull ? "success" : "warning"}>
            {data.autoPull ? text.admin.autopullOn : text.admin.autopullOff}
          </Badge>
        </CardHeader>
        <CardBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">{text.admin.autopullHint}</p>
          <p className="text-sm text-[var(--ink)]">
            {text.admin.chargeWith}: {data.payMethod === "card" ? text.portal.card : text.portal.ach}
          </p>
          {billError ? <p className="text-sm text-rose-700">{billError}</p> : null}
          {billMsg ? <p className="text-sm text-emerald-700">{billMsg}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={billing.isPending}
              onClick={() => {
                setBillMsg("");
                setBillError("");
                billing.mutate({ autoPull: !data.autoPull });
              }}
            >
              {data.autoPull ? text.admin.turnAutopullOff : text.admin.turnAutopullOn}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={billing.isPending}
              onClick={() => {
                setBillMsg("");
                setBillError("");
                billing.mutate({ payMethod: data.payMethod === "card" ? "ach" : "card" });
              }}
            >
              {data.payMethod === "card" ? text.admin.switchToAch : text.admin.switchToCard}
            </Button>
            {!data.autoPull ? (
              <Button
                size="sm"
                disabled={sendInvoices.isPending}
                onClick={() => {
                  setBillMsg("");
                  setBillError("");
                  sendInvoices.mutate();
                }}
              >
                {sendInvoices.isPending ? text.portal.pleaseWait : text.admin.sendInvoices}
              </Button>
            ) : null}
          </div>
        </CardBody>
      </Card>

      <Card interactive={false} className="mb-5">
        <CardHeader>
          <h2 className="font-semibold">{text.admin.utilities}</h2>
        </CardHeader>
        <CardBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">{text.admin.utilityHint}</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={power} onChange={(e) => setPower(e.target.checked)} />
            {text.admin.electricity}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={water} onChange={(e) => setWater(e.target.checked)} />
            {text.admin.water}
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">{text.admin.utilityRate}</span>
            <Input value={utilityRate} onChange={(e) => setUtilityRate(e.target.value)} />
          </label>
          <Button size="sm" className="w-fit" disabled={utilities.isPending} onClick={() => utilities.mutate()}>
            {utilities.isPending ? text.portal.pleaseWait : text.admin.utilitySave}
          </Button>
        </CardBody>
      </Card>

      <Card interactive={false} className="mb-5">
        <CardHeader>
          <h2 className="font-semibold">Access</h2>
        </CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-2">
          <Meta label="Gate code" value={data.gateCode || "—"} />
          <Meta
            label="Lots / vehicles"
            value={
              data.lots.length
                ? `${data.lots.length} lot${data.lots.length === 1 ? "" : "s"} · ${data.lots.map((l) => `#${l.number}`).join(", ")}`
                : "Unassigned"
            }
          />
          {(plateQueue ?? []).filter(
            (p) =>
              p.kind === "vehicle_plate" &&
              p.email.toLowerCase() === data.email.toLowerCase(),
          ).length > 0 && (
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                Plates owed
              </p>
              <div className="flex flex-wrap gap-2">
                {(plateQueue ?? [])
                  .filter(
                    (p) =>
                      p.kind === "vehicle_plate" &&
                      p.email.toLowerCase() === data.email.toLowerCase(),
                  )
                  .map((p) => (
                    <span
                      key={`${p.bookingId}-${p.detail}`}
                      className="rounded-lg border border-[var(--accent)]/35 bg-[var(--accent)]/12 px-2.5 py-1 text-xs font-medium text-[var(--ink)]"
                    >
                      {p.detail}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {data.lease && (
        <Card interactive={false} className="mb-5 border-[var(--accent)]/35 bg-[var(--accent)]/10">
          <CardHeader>
            <h2 className="font-semibold">Renewal follow-up</h2>
            <Badge
              tone={
                data.lease.noticeDue
                  ? "warning"
                  : data.lease.urgency === "overdue"
                    ? "danger"
                    : "neutral"
              }
            >
              {data.lease.noticeDue
                ? "Action needed"
                : data.lease.urgency === "overdue"
                  ? "Past renewal"
                  : "Tracking"}
            </Badge>
          </CardHeader>
          <CardBody className="space-y-3">
            {yardLeases.length > 1 ? (
              <ul className="text-sm text-[var(--muted)]">
                {yardLeases.map((yard) => (
                  <li key={yard.id}>
                    {yard.propertyName} · {yard.renewalDate || "—"}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-sm text-[var(--muted)]">
              {data.contractType === "fixed"
                ? "Fixed term — notify before the contract end / renewal date."
                : "Month-to-month runs until ended."}{" "}
              <span className="font-medium text-[var(--ink)]">
                Auto
              </span>{" "}
              queues an ops alert when notify-by hits; you still set renewal
              status by hand after that. Notify-by:{" "}
              <span className="font-medium text-[var(--ink)]">
                {data.lease.notifyByDate ?? "—"}
              </span>
              {data.lease.renewalDate
                ? ` · Renewal ${data.lease.renewalDate}`
                : ""}
              {data.lease.daysToRenewal != null
                ? ` · ${data.lease.daysToRenewal}d to renewal`
                : ""}
            </p>
            <ul className="grid gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs text-[var(--muted)] sm:grid-cols-2">
              {LEASE_STAGES.map((s) => (
                <li key={s.value}>
                  <span className="font-medium text-[var(--ink)]">
                    {s.label}
                  </span>
                  {" — "}
                  {s.hint}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end gap-3">
              <label className="block w-full min-w-0 space-y-1.5 sm:w-auto sm:min-w-[200px]">
                <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                  Renewal status
                </span>
                <SelectMenu
                  ariaLabel="Renewal status"
                  value={leaseStage}
                  onChange={(next) => setLeaseStage(next as LeaseStage)}
                  size="lg"
                  options={LEASE_STAGES.map((item) => ({
                    value: item.value,
                    label: item.label,
                  }))}
                />
              </label>
              <Button
                size="sm"
                disabled={saveLeaseStage.isPending}
                onClick={() => saveLeaseStage.mutate(leaseStage)}
              >
                {saveLeaseStage.isPending ? "Saving…" : "Save status"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={runAutoCheck.isPending}
                onClick={() => runAutoCheck.mutate()}
              >
                {runAutoCheck.isPending ? "Checking…" : "Run auto-check"}
              </Button>
            </div>
            {notifyMsg && (
              <p className="text-sm text-emerald-700">{notifyMsg}</p>
            )}
            {notifyError && (
              <p className="text-sm text-rose-700">{notifyError}</p>
            )}
          </CardBody>
        </Card>
      )}

      <Stagger className="grid gap-5 lg:grid-cols-3">
        <StaggerItem className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <h2 className="font-semibold">{text.admin.documents}</h2>
              <FileText className="h-4 w-4 text-[var(--muted)]" />
            </CardHeader>
            <CardBody className="space-y-8">
              <section className="space-y-6">
                <h3 className="font-semibold">{text.portal.lease}</h3>
                {yardLeases.map((yard) => (
                  <div key={yard.id} className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <YardCell
                        propertyId={yard.propertyId}
                        yards={properties}
                        showAddress
                        titleClassName="text-base"
                      />
                      <Badge tone={yard.status === "active" ? "success" : "neutral"}>
                        {yard.status || data.leaseStatus}
                      </Badge>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Meta label="Legal entity" value={yard.legalEntityName || "—"} />
                      <Meta label="Lease start" value={yard.startDate || "—"} />
                      <Meta label="Renewal date" value={yard.renewalDate || "—"} />
                      <Meta
                        label="Notice lead time"
                        value={
                          yard.notificationLeadDays
                            ? `${yard.notificationLeadDays} days before renewal`
                            : "—"
                        }
                      />
                      <Meta
                        label="Lots"
                        value={yard.lotNumbers.map((number) => `#${number}`).join(", ") || "Unassigned"}
                      />
                      <Meta label="Monthly rent" value={formatCurrency(yard.monthlyRent)} />
                    </div>
                    {yard.notes ? <p className="text-sm text-[var(--muted)]">{yard.notes}</p> : null}
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        leaseYard.current = yard.propertyId;
                        leaseFileRef.current?.click();
                      }}
                    >
                      {text.admin.uploadLease}
                    </Button>
                    <DocList
                      docs={data.documents.filter(
                        (doc) =>
                          doc.kind === "lease" &&
                          (doc.propertyId === yard.propertyId ||
                            (!doc.propertyId && yard.propertyId === data.propertyId)),
                      )}
                      empty={text.portal.noDocuments}
                    />
                  </div>
                ))}
                <div className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
                  <Meta label="Contract" value={data.contractType.replaceAll("_", " ")} />
                  <Meta label="Security deposit" value={formatCurrency(data.securityDeposit)} />
                  <Meta label="Gate code" value={data.gateCode || "—"} />
                  <Meta label="ACH" value={data.achEnabled ? "Enabled" : "Not set up"} />
                  <Meta
                    label={text.admin.achAuthOnFile}
                    value={
                      data.achAuthOnFile
                        ? `${data.achAuthSignedAt ?? "—"} (${data.achAuthSource ?? text.admin.achAuthFromSignup})`
                        : text.admin.achAuthMissing
                    }
                  />
                  {!data.achAuthOnFile ? (
                    <div className="sm:col-span-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={achAuth.isPending}
                        onClick={() => achAuth.mutate()}
                      >
                        {text.admin.achAuthMarkForm}
                      </Button>
                    </div>
                  ) : null}
                  <Meta label="Portal last login" value={data.portalLastLogin ?? "Never"} />
                </div>
                <input
                  ref={leaseFileRef}
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onUpload(file, "lease", leaseYard.current);
                    e.target.value = "";
                  }}
                />
              </section>

              <section className="space-y-3 border-t border-[var(--border)] pt-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">{text.admin.certificate}</h3>
                  <Badge tone={coiTone(data.certificate.status)}>
                    {data.certificate.status}
                  </Badge>
                </div>
                <details className="w-fit">
                  <summary className="inline-flex h-8 cursor-pointer list-none items-center rounded-lg border border-[var(--ink)] bg-[var(--ink)] px-2.5 text-xs font-medium text-[var(--accent)] [&::-webkit-details-marker]:hidden">
                    {text.portal.coiExampleAlt}
                  </summary>
                  <a href="/coi-example.png" target="_blank" rel="noreferrer" className="mt-3 block w-fit">
                    <img
                      src="/coi-example.png"
                      alt={text.portal.coiExampleAlt}
                      className="w-full max-w-xl cursor-pointer rounded-md border border-[var(--border)]"
                    />
                  </a>
                </details>
                <p className="text-sm text-[var(--ink)]">{text.portal.coiHint}</p>
                {yardLeases.map((yard) => (
                  <p key={yard.id} className="text-sm text-[var(--muted)]">
                    {yard.propertyName}
                    {yard.address ? ` · ${yard.address}` : ""}
                  </p>
                ))}
                <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Carrier
                  </span>
                  <Input
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Policy #
                  </span>
                  <Input
                    value={policyNumber}
                    onChange={(e) => setPolicyNumber(e.target.value)}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Effective
                  </span>
                  <Input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Expires
                  </span>
                  <Input
                    type="date"
                    value={expirationDate}
                    onChange={(e) => setExpirationDate(e.target.value)}
                  />
                </label>
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Additional insured on COI
                  </span>
                  <Input
                    value={additionalInsured}
                    onChange={(e) => setAdditionalInsured(e.target.value)}
                    placeholder={requiredEntity}
                  />
                </label>
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    Notes
                  </span>
                  <Input
                    value={coiNotes}
                    onChange={(e) => setCoiNotes(e.target.value)}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={saveCoi.isPending}
                  onClick={() => saveCoi.mutate()}
                >
                  {saveCoi.isPending ? "Saving…" : "Save COI"}
                </Button>
                {requiredEntity && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setAdditionalInsured(requiredEntity)}
                  >
                    Use yard entity name
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={coiUploading}
                  onClick={() => coiFileRef.current?.click()}
                >
                  {coiUploading ? text.admin.readingCoi : text.admin.uploadCoi}
                </Button>
                <input
                  ref={coiFileRef}
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  disabled={coiUploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onUpload(file, "insurance");
                    e.target.value = "";
                  }}
                />
              </div>
              {coiUploading && (
                <p className="inline-flex items-center gap-2 text-sm text-[var(--muted)]">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
                  {text.admin.readingCoi}
                </p>
              )}
              {coiMsg && (
                <p className="text-sm text-emerald-700">{coiMsg}</p>
              )}
              {coiError && (
                <p className="text-sm text-rose-700">{coiError}</p>
              )}
              <DocList
                docs={data.documents.filter((doc) => doc.kind === "insurance")}
                empty={text.portal.noDocuments}
              />
              </section>
              {uploadMsg && (
                <p className="text-sm text-emerald-700">{uploadMsg}</p>
              )}
              {uploadError && (
                <p className="text-sm text-rose-700">{uploadError}</p>
              )}
              <DocList
                docs={data.documents.filter(
                  (doc) => doc.kind !== "lease" && doc.kind !== "insurance",
                )}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="font-semibold">Invoices</h2>
            </CardHeader>
            <CardBody className="space-y-2">
              {data.invoices.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No invoices.</p>
              ) : (
                invoicePaging.slice.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-xl border border-[var(--border)] px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{inv.number ?? inv.id}</p>
                        <p className="text-xs text-[var(--muted)]">
                          Issued {inv.issuedAt} · Due {inv.dueDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {formatCurrency(inv.balance ?? inv.amount)}
                        </span>
                        <Badge tone={invoiceTone[inv.status]}>{inv.status}</Badge>
                      </div>
                    </div>
                    {inv.lines && inv.lines.length > 0 ? (
                      <ul className="mt-2 space-y-0.5 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
                        {inv.lines.map((line) => (
                          <li key={line.id} className="flex justify-between gap-2">
                            <span className="truncate">{line.description}</span>
                            <span className="shrink-0 tabular-nums">
                              {formatCurrency(line.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))
              )}
              {invoicePaging.total > invoicePaging.pageSize ? (
                <ListPagination
                  className="border-0 px-0 pt-2"
                  page={invoicePaging.page}
                  totalPages={invoicePaging.totalPages}
                  from={invoicePaging.from}
                  to={invoicePaging.to}
                  total={invoicePaging.total}
                  onPage={invoicePaging.setPage}
                />
              ) : null}
            </CardBody>
          </Card>
        </StaggerItem>

        <StaggerItem className="space-y-5">
          <Card glow>
            <CardHeader>
              <h2 className="font-semibold">Money</h2>
              <CreditCard className="h-4 w-4 text-[var(--muted)]" />
            </CardHeader>
            <CardBody className="space-y-3">
              <div className="rounded-xl bg-[var(--surface-muted)] px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                  Balance due
                </p>
                <p
                  className={`mt-1 text-2xl font-semibold ${
                    data.balanceDue > 0 ? "text-rose-600" : ""
                  }`}
                >
                  {formatCurrency(data.balanceDue)}
                </p>
              </div>
              {data.notes && (
                <p className="text-sm text-[var(--muted)]">{data.notes}</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="font-semibold">Payments</h2>
              <ShieldCheck className="h-4 w-4 text-[var(--muted)]" />
            </CardHeader>
            <CardBody className="space-y-2">
              {data.payments.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No payments yet.</p>
              ) : (
                paymentPaging.slice.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl bg-[var(--surface-muted)] px-3 py-2.5"
                  >
                    <div className="flex justify-between gap-2">
                      <p className="text-sm font-semibold">
                        {formatCurrency(p.amount)}
                      </p>
                      <Badge
                        tone={p.status === "cleared" ? "success" : p.status === "failed" ? "danger" : "warning"}
                      >
                        {p.status === "failed" ? text.portal.declined : p.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {p.method.toUpperCase()} · {p.paidAt}
                      {p.reference ? ` · ${p.reference}` : ""}
                    </p>
                  </div>
                ))
              )}
              {paymentPaging.total > paymentPaging.pageSize ? (
                <ListPagination
                  className="border-0 px-0 pt-2"
                  page={paymentPaging.page}
                  totalPages={paymentPaging.totalPages}
                  from={paymentPaging.from}
                  to={paymentPaging.to}
                  total={paymentPaging.total}
                  onPage={paymentPaging.setPage}
                />
              ) : null}
            </CardBody>
          </Card>

          {(data.moveOuts?.length ||
            data.emailLogs?.length ||
            data.supportLogs?.length ||
            data.cancellations?.length ||
            data.paymentApplications?.length) ? (
            <Card>
              <CardHeader>
                <h2 className="font-semibold">{text.admin.carlHistory}</h2>
              </CardHeader>
              <CardBody className="space-y-4 text-sm">
                {data.paymentApplications && data.paymentApplications.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {text.admin.paymentApplications}
                    </p>
                    <ul className="space-y-1">
                      {data.paymentApplications.slice(0, 15).map((row) => (
                        <li key={row.id} className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">{row.createdAt}</span>
                          <span>
                            {formatCurrency(row.amount)} → invoice
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {data.moveOuts && data.moveOuts.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {text.admin.moveOuts}
                    </p>
                    <ul className="space-y-1">
                      {data.moveOuts.map((row) => (
                        <li key={row.id}>
                          {row.moveOutDate} · lots {row.lotNumbers}
                          {row.depositAction ? ` · ${row.depositAction}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {data.supportLogs && data.supportLogs.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {text.admin.supportRequests}
                    </p>
                    <ul className="space-y-1">
                      {data.supportLogs.slice(0, 10).map((row) => (
                        <li key={row.id}>
                          <span className="font-medium text-[var(--ink)]">
                            {row.subject}
                          </span>
                          <span className="text-[var(--muted)]">
                            {" "}
                            · {row.createdAt}
                            {row.status ? ` · ${row.status}` : ""}
                          </span>
                          {row.body ? (
                            <p className="text-[var(--muted)]">{row.body}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {data.cancellations && data.cancellations.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {text.admin.cancellations}
                    </p>
                    <ul className="space-y-1">
                      {data.cancellations.map((row) => (
                        <li key={row.id}>
                          {row.effectiveDate} · lots {row.lotNumbers}
                          {row.reason ? ` · ${row.reason}` : ""}
                          {row.status ? ` · ${row.status}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {data.emailLogs && data.emailLogs.length > 0 ? (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {text.admin.emailsSent}
                    </p>
                    <ul className="space-y-1">
                      {data.emailLogs.slice(0, 10).map((row) => (
                        <li key={row.id}>
                          <span className="font-medium text-[var(--ink)]">
                            {row.subject}
                          </span>
                          <span className="text-[var(--muted)]">
                            {" "}
                            · {row.sentAt} → {row.sentTo}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          ) : null}
        </StaggerItem>
      </Stagger>
    </PageTransition>
  );
}

function DocList({
  docs,
  empty,
}: {
  docs: CustomerDetail["documents"];
  empty?: string;
}) {
  if (docs.length === 0) {
    return empty ? <p className="text-sm text-[var(--muted)]">{empty}</p> : null;
  }
  return (
    <div className="max-h-72 space-y-2 overflow-y-auto">
      {docs.map((doc) => {
        const src = doc.storagePath ? `${API_URL}/uploads/${doc.storagePath}` : "";
        const row = (
          <>
            <div>
              <p className="text-sm font-medium">{doc.name}</p>
              <p className="text-xs text-[var(--muted)]">
                {doc.uploadedAt}
                {doc.storagePath ? ` · ${doc.sizeKb} KB` : ""}
              </p>
              {doc.sourceFileName ? (
                <p className="text-[10px] text-[var(--muted)]">
                  {text.admin.carlSourceFile}: {doc.sourceFileName}
                </p>
              ) : null}
              {!src ? (
                <p className="mt-1 text-xs text-amber-800">
                  {text.admin.documentNotVerified}
                </p>
              ) : null}
            </div>
            {src ? (
              <span className="text-xs font-medium text-[var(--accent-ink)]">
                {text.portal.openFile}
              </span>
            ) : null}
          </>
        );
        const className = "flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2.5";
        return src ? (
          <a key={doc.id} href={src} target="_blank" rel="noreferrer" className={className}>
            {row}
          </a>
        ) : (
          <div key={doc.id} className={className}>
            {row}
          </div>
        );
      })}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}

function coiTone(
  status: string,
): "success" | "warning" | "danger" | "neutral" | "accent" {
  if (status === "valid") return "success";
  if (status === "expiring") return "warning";
  if (status === "mismatch" || status === "expired" || status === "missing")
    return "danger";
  return "neutral";
}
