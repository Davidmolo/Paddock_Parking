export type SettingsTab = "quickbooks" | "archived";

export function parseSettingsTab(raw: string | undefined): SettingsTab {
  return raw === "archived" ? "archived" : "quickbooks";
}