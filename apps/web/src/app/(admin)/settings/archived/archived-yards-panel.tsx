"use client";

import { memo, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderArchive, MapPin, RotateCcw } from "lucide-react";
import { endpoints } from "@/lib/api";
import { queryKeys } from "@/lib/prefetch";
import { useApp } from "@/components/app-provider";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { yardTitle } from "@/components/lots/blank-yard";
import { text } from "@/constants/text";
import { usePagination } from "@/hooks/use-pagination";
import { ListPagination } from "@/components/ui/list-pagination";

export const ArchivedYardsPanel = memo(function ArchivedYardsPanel() {
  const queryClient = useQueryClient();
  const { refreshProperties } = useApp();
  const pageSize = text.admin.archivedListPageSize;

  const { data: archivedYards, isPending } = useQuery({
    queryKey: [...queryKeys.yards(), "archived"],
    queryFn: () => endpoints.yardsArchived(),
  });

  const yardRows = archivedYards ?? [];
  const yardsPage = usePagination(yardRows, pageSize);

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.yards() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.archivedInventory() });
    void queryClient.invalidateQueries({ queryKey: ["lots"] });
    void refreshProperties();
  }, [queryClient, refreshProperties]);

  const restoreLand = useMutation({
    mutationFn: (id: string) => endpoints.restoreYard(id),
    onSuccess: invalidate,
  });

  const onRestore = useCallback(
    (id: string) => {
      restoreLand.mutate(id);
    },
    [restoreLand],
  );

  return (
    <Card>
      <CardBody className="p-0">
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
          <FolderArchive className="h-5 w-5 text-[var(--muted)]" />
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {text.admin.archivedLand}
          </h2>
        </div>
        {isPending ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : !yardRows.length ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--muted)]">
            {text.admin.archivedLandEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {yardsPage.slice.map((yard) => (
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
                  onClick={() => onRestore(yard.id)}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {text.admin.restoreYard}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <ListPagination
          page={yardsPage.page}
          totalPages={yardsPage.totalPages}
          from={yardsPage.from}
          to={yardsPage.to}
          total={yardsPage.total}
          onPage={yardsPage.setPage}
        />
      </CardBody>
    </Card>
  );
});