"use client";

import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { SITE_PHONE, SITE_PHONE_TEL } from "@/lib/site-content";
import { text } from "@/constants/text";

export function TemplateStickyCta() {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-[var(--site-ink)]/95 p-3 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-lg gap-2">
        <a
          href={SITE_PHONE_TEL}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 py-3 text-sm font-bold text-white"
        >
          <Phone className="h-4 w-4" />
          Call
        </a>
        <Link
          href="/book/spots"
          className="mkt-btn-shine inline-flex flex-[1.4] items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold text-[var(--site-accent-ink)]"
        >
          {text.siteTemplates.shared.bookCta}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}