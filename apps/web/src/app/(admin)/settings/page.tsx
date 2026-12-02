import { Suspense } from "react";
import { SettingsPage } from "./settings-page";
import { parseSettingsTab } from "./settings-types";

type Props = { searchParams: Promise<{ tab?: string }> };

export default async function SettingsIndexPage({ searchParams }: Props) {
  const params = await searchParams;
  const initialTab = parseSettingsTab(params.tab);
  return (
    <Suspense fallback={null}>
      <SettingsPage initialTab={initialTab} />
    </Suspense>
  );
}