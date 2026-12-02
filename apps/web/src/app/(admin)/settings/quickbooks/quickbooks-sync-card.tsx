"use client";

import { memo } from "react";
import { RefreshCw } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { text } from "@/constants/text";

type Props = {
  connected: boolean;
  autoSyncCron?: string;
  lastSyncSummary?: string;
  syncing: boolean;
  onSync: () => void;
};

export const QuickBooksSyncCard = memo(function QuickBooksSyncCard({
  connected,
  autoSyncCron,
  lastSyncSummary,
  syncing,
  onSync,
}: Props) {
  if (!connected) return null;

  return (
    <Card>
      <CardBody className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1 text-sm text-[var(--muted)]">
          {lastSyncSummary ? (
            <p className="text-[var(--ink)]">{lastSyncSummary}</p>
          ) : null}
          {autoSyncCron ? (
            <p>{text.admin.quickBooksAutoSyncHint(autoSyncCron)}</p>
          ) : null}
        </div>
        <Button size="sm" disabled={syncing} onClick={onSync}>
          <RefreshCw className={syncing ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} />
          {syncing ? text.admin.quickBooksSyncing : text.admin.quickBooksSyncNow}
        </Button>
      </CardBody>
    </Card>
  );
});