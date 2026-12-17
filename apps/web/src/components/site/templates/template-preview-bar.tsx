"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { text } from "@/constants/text";
import { TEMPLATE_OPTIONS, templatePath, templateRouteBase } from "@/components/site/templates/types";
import { cn } from "@/lib/utils";

type Props = {
  activeId: string;
  title: string;
};

export function TemplatePreviewBar({ activeId, title }: Props) {
  const base = templateRouteBase(usePathname() ?? "");
  return (
    <div className="sticky top-0 z-[60] border-b border-white/15 bg-[var(--ink)]/95 text-white backdrop-blur-sm">
      <div className="book-shell flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Link
            href={base}
            className="inline-flex items-center gap-1.5 font-medium text-white/80 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            {text.siteTemplates.pickerTitle}
          </Link>
          <span className="hidden text-white/40 sm:inline">·</span>
          <span className="truncate font-semibold text-[var(--accent)]">{title}</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white/90">
            {text.siteTemplates.previewBadge}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {TEMPLATE_OPTIONS.map((opt) => (
            <Link
              key={opt.id}
              href={templatePath(opt.id, base)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                opt.id === activeId
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "text-white/70 hover:bg-white/10 hover:text-white",
              )}
            >
              {opt.id === "fleet-trust"
                ? "A"
                : opt.id === "secure-yard"
                  ? "B"
                  : "C"}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}