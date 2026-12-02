"use client";

import { memo } from "react";
import { PageHeader } from "@/components/page-header";
import { text } from "@/constants/text";

/** Static header — does not re-render when settings child routes update. */
export const SettingsScreenChrome = memo(function SettingsScreenChrome() {
  return (
    <PageHeader
      title={text.admin.settings}
      subtitle={text.admin.settingsPageSubtitle}
    />
  );
});