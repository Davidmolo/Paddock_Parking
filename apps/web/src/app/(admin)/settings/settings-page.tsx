"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { catalogEntry } from "@/lib/property-catalog";
import { PageTransition } from "@/components/ui/motion";
import { SettingsScreenChrome } from "./settings-screen-chrome";
import { SettingsTabBar } from "./settings-tab-bar";
import { SettingsTabPanels } from "./settings-tab-panels";
import type { SettingsTab } from "./settings-types";

function urlForTab(tab: SettingsTab) {
  return tab === "archived" ? "/settings?tab=archived" : "/settings";
}

export function SettingsPage({ initialTab }: { initialTab: SettingsTab }) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [qbFlash, setQbFlash] = useState("");

  useEffect(() => {
    const qb = searchParams.get("quickbooks");
    if (!qb) return;
    setTab("quickbooks");
    const reason = searchParams.get("reason");
    const yard = searchParams.get("propertyId");
    const yardName = yard
      ? catalogEntry(yard)?.shortName ?? yard
      : undefined;
    if (qb === "connected") {
      setQbFlash(
        yardName
          ? `QuickBooks connected for ${yardName}. Open Financials → Invoice and click Sync from QB.`
          : "QuickBooks company connected. Open Financials → Invoice and click Sync from QB.",
      );
      void queryClient.invalidateQueries({ queryKey: ["quickbooks-status"] });
    } else if (qb === "error") {
      setQbFlash(
        reason
          ? `QuickBooks connection failed: ${decodeURIComponent(reason)}`
          : "QuickBooks connection failed.",
      );
    }
    const clean = urlForTab("quickbooks");
    window.history.replaceState(null, "", clean);
  }, [searchParams, queryClient]);

  const onTab = useCallback((next: SettingsTab) => {
    setTab(next);
    const url = urlForTab(next);
    if (window.location.pathname + window.location.search !== url) {
      window.history.replaceState(null, "", url);
    }
  }, []);

  return (
    <PageTransition>
      <SettingsScreenChrome />
      {qbFlash ? (
        <p className="mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--ink)]">
          {qbFlash}
        </p>
      ) : null}
      <SettingsTabBar tab={tab} onTab={onTab} className="mb-4" />
      <SettingsTabPanels tab={tab} />
    </PageTransition>
  );
}