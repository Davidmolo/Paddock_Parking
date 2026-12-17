import { redirect } from "next/navigation";

/** Standalone preview entry — safe to share on Vercel (no production gate). */
export default function DavidPreviewEntryPage() {
  redirect("/david-templates");
}