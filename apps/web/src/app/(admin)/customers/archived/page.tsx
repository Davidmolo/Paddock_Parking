"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Archive } from "lucide-react";
import { endpoints } from "@/lib/api";
import {
  CustomerCompanyCell,
  CustomerEmailCell,
  CustomerPhoneCell,
} from "@/components/customers/customer-contact-cells";
import { propertyParam, queryKeys } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/ui/motion";
import { Card, CardBody } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { text } from "@/constants/text";
import { YardCell } from "@/components/yard-name-block";
import { usePagination } from "@/hooks/use-pagination";
import { ListPagination } from "@/components/ui/list-pagination";

export default function CustomersArchivedPage() {
  const { propertyId, properties } = useApp();
  const { data, isPending } = useQuery({
    queryKey: queryKeys.customers(propertyId, "", "archive"),
    queryFn: () =>
      endpoints.customers({
        propertyId: propertyParam(propertyId),
        archive: "only",
      }),
  });

  const rows = data ?? [];
  const list = usePagination(rows, text.admin.archivedListPageSize);

  return (
    <PageTransition>
      <PageHeader
        title={text.admin.customersArchivedTitle}
        subtitle={text.admin.customersArchivedSubtitle}
      />
      <Card className="mt-6">
        <CardBody className="p-0">
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
            <Archive className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {text.admin.customersInactiveSection}
            </h2>
          </div>
          {isPending ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !rows.length ? (
            <p className="px-4 py-10 text-center text-sm text-[var(--muted)]">
              {text.admin.customersArchivedEmpty}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">{text.admin.customersColEmail}</th>
                    <th className="px-4 py-3">{text.admin.customersColPhone}</th>
                    <th className="px-4 py-3">Yard</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {list.slice.map((row) => (
                    <tr key={row.id} className="bg-[var(--surface)]">
                      <td className="px-4 py-3">
                        <CustomerCompanyCell
                          customer={row}
                          href={`/customers/${row.id}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <CustomerEmailCell email={row.email} />
                      </td>
                      <td className="px-4 py-3">
                        <CustomerPhoneCell phone={row.phone} />
                      </td>
                      <td className="px-4 py-3">
                        <YardCell
                          propertyId={row.propertyId}
                          yards={properties}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/customers/${row.id}`}
                          className="text-sm font-medium text-[var(--accent)] hover:underline"
                        >
                          Open profile
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ListPagination
            page={list.page}
            totalPages={list.totalPages}
            from={list.from}
            to={list.to}
            total={list.total}
            onPage={list.setPage}
          />
        </CardBody>
      </Card>
    </PageTransition>
  );
}