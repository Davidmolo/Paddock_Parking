"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, FolderArchive, MapPin, RotateCcw } from "lucide-react";
import { endpoints } from "@/lib/api";
import { queryKeys } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/ui/motion";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { yardTitle } from "@/components/lots/blank-yard";
import type { YardSpace } from "@/components/lots/types";
import { text } from "@/constants/text";

type ArchivedLotRow = {
  yardId: string;
  yardName: string;
  space: YardSpace;
};

export default function ArchivedSettingsPage() {
  const queryClient = useQueryClient();
  const { refreshProperties } = useApp();

  const { data: archivedYards, isPending: yardsPending } = useQuery({
    queryKey: [...queryKeys.yards(), "archived"],
    queryFn: () => endpoints.yardsArchived(),
  });

  const { data: allYards, isPending: allPending } = useQuery({
    queryKey: queryKeys.archivedInventory(),
    queryFn: () => endpoints.yardsIncludingArchived(),
  });

  const archivedLots = useMemo(() => {
    const rows: ArchivedLotRow[] = [];
    for (const yard of allYards ?? []) {
      const yardName = yardTitle(yard.name, yard.id, yard.address);
      for (const space of yard.spaces ?? []) {
        if (space.archived) rows.push({ yardId: yard.id, yardName, space });
      }
    }
    rows.sort(
      (a, b) =>
        a.yardName.localeCompare(b.yardName) || a.space.label.localeCompare(b.space.label),
    );
    return rows;
  }, [allYards]);

  const loading = yardsPending || allPending;

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.yards() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.archivedInventory() });
    void queryClient.invalidateQueries({ queryKey: ["lots"] });
    void refreshProperties();
  }

  const restoreLand = useMutation({
    mutationFn: (id: string) => endpoints.restoreYard(id),
    onSuccess: invalidateAll,
  });

  const restoreLot = useMutation({
    mutationFn: (args: { yardId: string; spaceId: string }) =>
      endpoints.restoreYardSpace(args.yardId, args.spaceId),
    onSuccess: invalidateAll,
  });

  return (
    <PageTransition>
      <PageHeader
        title={text.admin.archivedNav}
        subtitle="Undo archive for drawn yards and spaces removed from Inventory."
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-muted)] text-[var(--ink)]">
                <FolderArchive className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">{text.admin.archivedLand}</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{text.admin.archivedLandHint}</p>
              </div>
            </div>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !(archivedYards ?? []).length ? (
              <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--muted)]">
                {text.admin.archivedLandEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                {(archivedYards ?? []).map((yard) => (
                  <li
                    key={yard.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--ink)]">
                        {yardTitle(yard.name, yard.id, yard.address)}
                      </p>
                      {yard.address ? (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--muted)]">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {yard.address}
                        </p>
                      ) : null}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={restoreLand.isPending}
                      onClick={() => restoreLand.mutate(yard.id)}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                      {text.admin.restoreYard}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-muted)] text-[var(--ink)]">
                <Archive className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">{text.admin.archivedLots}</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{text.admin.archivedLotsHint}</p>
              </div>
            </div>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !archivedLots.length ? (
              <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--muted)]">
                {text.admin.archivedLotsEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                {archivedLots.map(({ yardId, yardName, space }) => (
                  <li
                    key={`${yardId}-${space.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--ink)]">{space.label}</p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">{yardName}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={restoreLot.isPending}
                      onClick={() => restoreLot.mutate({ yardId, spaceId: space.id })}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                      {text.admin.restoreSpace}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </PageTransition>
  );
}