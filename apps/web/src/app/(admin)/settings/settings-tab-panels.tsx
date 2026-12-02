"use client";

import { memo } from "react";
import type { SettingsTab } from "./settings-types";
import { QuickBooksPanel } from "./quickbooks-panel";
import { ArchivedInventoryPanel } from "./archived-inventory-panel";
import { cn } from "@/lib/utils";

type Props = { tab: SettingsTab };

/**
 * Parent keeps both children mounted; visibility only changes.
 * Switching tabs does not remount panels or reload the settings route.
 */
export const SettingsTabPanels = memo(function SettingsTabPanels({ tab }: Props) {
  return (
    <>
      <section
        role="tabpanel"
        aria-hidden={tab !== "quickbooks"}
        className={cn(tab !== "quickbooks" && "hidden")}
      >
        <QuickBooksPanel />
      </section>
      <section
        role="tabpanel"
        aria-hidden={tab !== "archived"}
        className={cn(tab !== "archived" && "hidden")}
      >
        <ArchivedInventoryPanel />
      </section>
    </>
  );
});