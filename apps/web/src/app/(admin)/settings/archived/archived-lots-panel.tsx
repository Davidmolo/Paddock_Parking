"use client";

import { memo, useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, RotateCcw } from "lucide-react";
import { endpoints } from "@/lib/api";
import { queryKeys } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { yardTitle } from "@/components/lots/blank-yard";
import type { YardSpace } from "@/components/lots/types";
import { text } from "@/constants/text";
import { usePagination } from "@/hooks/use-pagination";
import { ListPagination } from "@/components/ui/list-pagination";

type ArchivedLotRow = {
  yardId: string;
  yardName: string;
  space: YardSpace;
};

export const ArchivedLotsPanel = memo(function ArchivedLotsPanel() {
  const queryClient = useQueryClient();
  const { refreshProperties } = useApp();
  const pageSize = text.admin.archivedListPageSize;

  const { data: allYards, isPending } = useQuery({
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
        a.yardName.localeCompare(b.yardName) ||
        a.space.label.localeCompare(b.space.label),
    );
    return rows;
  }, [allYards]);

  const lotsPage = usePagination(archivedLots, pageSize);

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.yards() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.archivedInventory() });
    void queryClient.invalidateQueries({ queryKey: ["lots"] });
    void refreshProperties();
  }, [queryClient, refreshProperties]);

  const restoreLot = useMutation({
    mutationFn: (args: { yardId: string; spaceId: string }) =>
      endpoints.restoreYardSpace(args.yardId, args.spaceId),
    onSuccess: invalidate,
  });

  const onRestore = useCallback(
    (yardId: string, spaceId: string) => {
      restoreLot.mutate({ yardId, spaceId });
    },
    [restoreLot],
  );

  return (
    <Card>
      <CardBody className="p-0">
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
          <Archive className="h-5 w-5 text-[var(--muted)]" />
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {text.admin.archivedLots}
          </h2>
        </div>
        {isPending ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : !archivedLots.length ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--muted)]">
            {text.admin.archivedLotsEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {lotsPage.slice.map(({ yardId, yardName, space }) => (
              <li
                key={`${yardId}-${space.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--ink)]">
                    {space.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {yardName}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={restoreLot.isPending}
                  onClick={() => onRestore(yardId, space.id)}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {text.admin.restoreSpace}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <ListPagination
          page={lotsPage.page}
          totalPages={lotsPage.totalPages}
          from={lotsPage.from}
          to={lotsPage.to}
          total={lotsPage.total}
          onPage={lotsPage.setPage}
        />
      </CardBody>
    </Card>
  );
});