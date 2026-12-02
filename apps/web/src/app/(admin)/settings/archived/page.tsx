import { redirect } from "next/navigation";

export default function LegacySettingsArchivedPage() {
  redirect("/settings?tab=archived");
}