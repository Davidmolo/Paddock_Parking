"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "lucide-react";
import { endpoints } from "@/lib/api";
import { text } from "@/constants/text";
import {
  LEASE_AGREEMENT_FULL,
  PERSONAL_GUARANTY_FULL,
} from "@/lib/book-lease-copy";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/ui/motion";
import { Card, CardBody } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import { usePortalEmail } from "./portal-email";
import { formatPortalDate } from "./format";
import type { PortalSignatureBlockProps, PortalYardLeaseProps } from "./types";

export function PortalLeaseScreen() {
  const email = usePortalEmail();
  const { data, isPending } = useQuery({
    queryKey: ["portal-home", email],
    queryFn: () => endpoints.portalHome(email),
  });
  const yards = data?.yards ?? [];
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <PageTransition>
      <PageHeader title={text.portal.lease} subtitle={text.portal.leaseSubtitle} />
      {isPending && !data ? (
        <Skeleton className="h-80" />
      ) : yards.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-sm text-[var(--muted)]">{text.portal.leaseEmpty}</p>
          </CardBody>
        </Card>
      ) : (
        <div className="grid gap-2">
          {yards.map((yard) => (
            <YardLease
              key={yard.propertyId}
              yard={yard}
              open={openId === yard.propertyId}
              onToggle={() =>
                setOpenId((current) =>
                  current === yard.propertyId ? null : yard.propertyId,
                )
              }
            />
          ))}
        </div>
      )}
    </PageTransition>
  );
}

function YardLease({
  yard,
  open,
  onToggle,
}: PortalYardLeaseProps & { open: boolean; onToggle: () => void }) {
  const lease = yard.signedLease;
  const lots = yard.lotNumbers.map((number) => `#${number}`).join(", ");
  const started = yard.startDate
    ? `${text.portal.leaseStart} ${formatPortalDate(yard.startDate)}`
    : "";
  const meta = [lots, formatCurrency(yard.monthlyRent), started].filter(Boolean).join(" · ");

  return (
    <Card interactive={false} className="overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--surface-muted)]"
        onClick={onToggle}
      >
        <div className="min-w-0">
          <p className="font-semibold text-[var(--ink)]">{yard.name || text.portal.lease}</p>
          <p className="truncate text-sm text-[var(--muted)]">{meta}</p>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[var(--muted)]" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted)]" />
        )}
      </button>
      {open ? (
        <CardBody className="grid gap-6 border-t border-[var(--border)]">
          {lease ? (
            <>
              <p className="text-sm text-[var(--muted)]">
                {text.portal.signedOn} {formatPortalDate(lease.signatureDate)}
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                {LEASE_AGREEMENT_FULL}
              </p>
              <SignatureBlock
                label={text.portal.lessee}
                name={lease.lesseeName}
                signature={lease.lesseeSignature}
              />
              {lease.guarantorSignature ? (
                <>
                  <h3 className="text-sm font-semibold">{text.portal.guarantyTitle}</h3>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                    {PERSONAL_GUARANTY_FULL}
                  </p>
                  <SignatureBlock
                    label={text.portal.guarantor}
                    name={lease.guarantorName}
                    signature={lease.guarantorSignature}
                  />
                </>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-[var(--muted)]">{text.portal.leaseEmpty}</p>
          )}
          {yard.documents.length > 0 ? (
            <ul className="grid gap-2">
              {yard.documents.map((doc) => {
                const src = doc.storagePath
                  ? `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001"}/uploads/${doc.storagePath}`
                  : "";
                return (
                  <li key={doc.id} className="text-sm">
                    {src ? (
                      <a
                        className="font-semibold text-[var(--accent-ink)]"
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {doc.name}
                      </a>
                    ) : (
                      <span>
                        {doc.name}
                        <span className="mt-0.5 block text-xs text-amber-800">
                          {text.portal.fileNotVerified}
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </CardBody>
      ) : null}
    </Card>
  );
}

function SignatureBlock({ label, name, signature }: PortalSignatureBlockProps) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
        {label}
      </p>
      <p className="mt-1 font-semibold text-[var(--ink)]">{name}</p>
      <p className="mt-2 font-display text-lg text-[var(--ink)]">{signature}</p>
    </div>
  );
}