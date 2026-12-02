"use client";

import { memo } from "react";
import { Link2 } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { text } from "@/constants/text";

type Status = {
  ready?: boolean;
  connected?: boolean;
  message?: string;
  intuitAppName?: string;
  environment?: string;
};

type Props = {
  status: Status | undefined;
  connectedCount: number;
  yardTotal: number;
  devConnecting: boolean;
  onDevConnect: () => void;
};

export const QuickBooksHeaderCard = memo(function QuickBooksHeaderCard({
  status,
  connectedCount,
  yardTotal,
  devConnecting,
  onDevConnect,
}: Props) {
  return (
    <Card>
      <CardBody className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            {text.admin.quickBooks}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {status?.message ?? text.admin.quickBooksWait}
          </p>
          <p className="mt-2 text-sm text-[var(--ink)]">
            {text.admin.quickBooksConnectedCount(connectedCount, yardTotal)}
          </p>
        </div>
        {status?.connected ? (
          <Badge tone="success">{text.admin.quickBooksConnected}</Badge>
        ) : status?.ready ? (
          <p className="text-sm text-[var(--muted)]">
            {text.admin.quickBooksConnectPerYard}
          </p>
        ) : process.env.NODE_ENV === "development" ? (
          <Button size="sm" disabled={devConnecting} onClick={onDevConnect}>
            <Link2 className="mr-2 h-4 w-4" />
            {devConnecting
              ? text.admin.quickBooksConnectOpening
              : text.admin.quickBooksDevConnect}
          </Button>
        ) : (
          <p className="text-sm text-[var(--muted)]">{text.admin.quickBooksWait}</p>
        )}
      </CardBody>
    </Card>
  );
});