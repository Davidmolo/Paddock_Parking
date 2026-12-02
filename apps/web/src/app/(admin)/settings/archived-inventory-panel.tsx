"use client";

import { memo } from "react";
import { ArchivedLotsPanel } from "./archived/archived-lots-panel";
import { ArchivedYardsPanel } from "./archived/archived-yards-panel";

export const ArchivedInventoryPanel = memo(function ArchivedInventoryPanel() {
  return (
    <div className="space-y-8">
      <ArchivedYardsPanel />
      <ArchivedLotsPanel />
    </div>
  );
});