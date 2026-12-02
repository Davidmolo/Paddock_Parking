"use client";

import { memo } from "react";
import { Button } from "@/components/ui/button";
import { text } from "@/constants/text";
import type { QuickBooksConnectionRow } from "./types";

type Props = {
  loading: boolean;
  connections: QuickBooksConnectionRow[];
  disconnectingRealmId: string | null;
  onDisconnect: (realmId: string) => void;
};

export const QuickBooksConnectionsTable = memo(
  function QuickBooksConnectionsTable({
    loading,
    connections,
    disconnectingRealmId,
    onDisconnect,
  }: Props) {
    return (
      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
          {text.admin.quickBooksConnectionsTitle}
        </h3>
        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3">{text.admin.quickBooksColYard}</th>
                <th className="px-4 py-3">{text.admin.quickBooksColRealm}</th>
                <th className="px-4 py-3">{text.admin.quickBooksColEnvironment}</th>
                <th className="px-4 py-3">{text.admin.quickBooksColConnected}</th>
                <th className="px-4 py-3">{text.admin.quickBooksColLastSync}</th>
                <th className="px-4 py-3">{text.admin.quickBooksColAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {!loading && connections.length === 0 ? (
                <tr>
                  <td
                    className="px-4 py-8 text-center text-[var(--muted)]"
                    colSpan={6}
                  >
                    {text.admin.quickBooksConnectionsEmpty}
                  </td>
                </tr>
              ) : (
                connections.map((row) => (
                  <tr key={row.realmId} className="bg-[var(--surface)]">
                    <td className="px-4 py-3 text-[var(--ink)]">
                      {row.yardShortName ?? text.admin.quickBooksYardUnassigned}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--ink)]">
                      {row.realmId}
                    </td>
                    <td className="px-4 py-3">{row.environment}</td>
                    <td className="px-4 py-3">{row.connectedAt}</td>
                    <td className="max-w-[14rem] px-4 py-3 text-xs text-[var(--muted)]">
                      {row.lastSyncSummary ?? row.lastSyncAt ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={disconnectingRealmId === row.realmId}
                        onClick={() => onDisconnect(row.realmId)}
                      >
                        {disconnectingRealmId === row.realmId
                          ? text.admin.quickBooksDisconnecting
                          : text.admin.quickBooksDisconnect}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  },
);