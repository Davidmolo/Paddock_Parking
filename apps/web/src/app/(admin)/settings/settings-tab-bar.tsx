"use client";

import { memo } from "react";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";
import type { SettingsTab } from "./settings-types";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "quickbooks", label: text.admin.quickBooks },
  { id: "archived", label: text.admin.settingsTabArchived },
];

export const SettingsTabBar = memo(function SettingsTabBar({
  tab,
  onTab,
  className,
}: {
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  className?: string;
}) {
  return (
    <nav
      aria-label={text.admin.settingsTabsAria}
      role="tablist"
      className={cn("flex gap-1 border-b border-[var(--border)]", className)}
    >
      {TABS.map((item) => {
        const active = item.id === tab;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onTab(item.id)}
            className={cn(
              "relative px-3 py-2 text-[13px] font-medium whitespace-nowrap",
              active
                ? "text-[var(--ink)] after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-[var(--ink)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
});