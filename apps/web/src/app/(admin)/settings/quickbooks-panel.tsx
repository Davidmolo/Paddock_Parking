"use client";

import { memo, useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { endpoints } from "@/lib/api";
import { QuickBooksHeaderCard } from "./quickbooks/quickbooks-header-card";
import { QuickBooksYardsTable } from "./quickbooks/quickbooks-yards-table";
import { QuickBooksConnectionsTable } from "./quickbooks/quickbooks-connections-table";
import { QuickBooksSyncCard } from "./quickbooks/quickbooks-sync-card";
import { QUICKBOOKS_YARD_ROWS } from "./quickbooks/quickbooks-yards";
import type { QuickBooksConnectionRow } from "./quickbooks/types";

const QB_STATUS_KEY = ["quickbooks-status"] as const;

export const QuickBooksPanel = memo(function QuickBooksPanel() {
  const queryClient = useQueryClient();
  const [connectingPropertyId, setConnectingPropertyId] = useState<string | null>(
    null,
  );
  const [disconnectingRealmId, setDisconnectingRealmId] = useState<string | null>(
    null,
  );

  const qb = useQuery({
    queryKey: QB_STATUS_KEY,
    queryFn: () => endpoints.quickBooksStatus(),
    staleTime: 60_000,
    refetchOnMount: true,
  });

  const devConnect = useMutation({
    mutationFn: () => endpoints.quickBooksDevConnect(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QB_STATUS_KEY });
    },
  });

  const qbSync = useMutation({
    mutationFn: () => endpoints.quickBooksSync(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QB_STATUS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
  });

  const qbDisconnect = useMutation({
    mutationFn: (realmId: string) => endpoints.quickBooksDisconnect(realmId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QB_STATUS_KEY });
    },
  });

  const connections = (qb.data?.connections ?? []) as QuickBooksConnectionRow[];

  const connectionByProperty = useMemo(() => {
    const map = new Map<string, QuickBooksConnectionRow>();
    for (const row of connections) {
      if (row.propertyId) map.set(row.propertyId, row);
    }
    return map;
  }, [connections]);

  const connectedCount = connectionByProperty.size;
  const ready = Boolean(qb.data?.ready);

  const startYardConnect = useCallback(
    async (propertyId: string) => {
      if (!ready) return;
      setConnectingPropertyId(propertyId);
      try {
        const { authorizeUrl } = await endpoints.quickBooksConnect(propertyId);
        window.location.assign(authorizeUrl);
      } catch {
        setConnectingPropertyId(null);
      }
    },
    [ready],
  );

  const startDevConnect = useCallback(() => {
    devConnect.mutate();
  }, [devConnect]);

  const disconnectConnection = useCallback(
    (realmId: string) => {
      setDisconnectingRealmId(realmId);
      qbDisconnect.mutate(realmId, {
        onSettled: () => setDisconnectingRealmId(null),
      });
    },
    [qbDisconnect],
  );

  return (
    <div className="space-y-6">
      <QuickBooksHeaderCard
        status={qb.data}
        connectedCount={connectedCount}
        yardTotal={QUICKBOOKS_YARD_ROWS.length}
        devConnecting={devConnect.isPending}
        onDevConnect={startDevConnect}
      />
      <QuickBooksSyncCard
        connected={Boolean(qb.data?.connected) && connections.length > 0}
        autoSyncCron={qb.data?.autoSyncCron}
        lastSyncSummary={qb.data?.lastSyncSummary}
        syncing={qbSync.isPending}
        onSync={() => qbSync.mutate()}
      />
      <QuickBooksYardsTable
        loading={qb.isPending && !qb.data}
        yards={QUICKBOOKS_YARD_ROWS}
        connectionByProperty={connectionByProperty}
        ready={ready}
        connectingPropertyId={connectingPropertyId}
        onConnect={startYardConnect}
      />
      <QuickBooksConnectionsTable
        loading={qb.isPending && !qb.data}
        connections={connections}
        disconnectingRealmId={disconnectingRealmId}
        onDisconnect={disconnectConnection}
      />
    </div>
  );
});