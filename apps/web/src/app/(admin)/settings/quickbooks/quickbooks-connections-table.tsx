"use client";

import { memo } from "react";
import { Loader2, Unplug } from "lucide-react";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";
import type { QuickBooksConnectionRow } from "./types";

type Props = {
  loading: boolean;
  connections: QuickBooksConnectionRow[];
  disconnectingRealmId: string | null;
  onDisconnect: (realmId: string) => void;
};

const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--surface-muted)] hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40";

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
                <th className="px-4 py-3 w-12">
                  <span className="sr-only">{text.admin.quickBooksColAction}</span>
                </th>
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
                connections.map((row) => {
                  const busy = disconnectingRealmId === row.realmId;
                  return (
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
                        <button
                          type="button"
                          className={cn(iconBtn)}
                          disabled={busy}
                          title={text.admin.quickBooksDisconnect}
                          aria-label={text.admin.quickBooksDisconnectAria}
                          onClick={() => onDisconnect(row.realmId)}
                        >
                          {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Unplug className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  },
);