/** TEMP: David design preview — remove this route tree after `/book` is rebuilt. */
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ExternalLink, Sparkles } from "lucide-react";
import { BookChrome, BOOK_SHELL } from "@/components/book/book-chrome";
import { TEMPLATE_OPTIONS, templatePath, templateRouteBase } from "@/components/site/templates/types";
import { MARKETING_IMAGE_SIZE, MARKETING_PHOTOS } from "@/lib/site-content";
import { text } from "@/constants/text";

const TEMPLATE_COPY: Record<
  (typeof TEMPLATE_OPTIONS)[number]["id"],
  { name: string; tagline: string; bullets: string[] }
> = {
  "fleet-trust": {
    name: text.siteTemplates.fleetTrust.name,
    tagline: text.siteTemplates.fleetTrust.usp,
    bullets: ["Full-bleed cinematic navy hero", "Trust marquee", "Floating stat cards", "Fleet energy"],
  },
  "secure-yard": {
    name: text.siteTemplates.secureYard.name,
    tagline: text.siteTemplates.secureYard.usp,
    bullets: ["50/50 split + portal mock", "Orange compare band", "Horizontal stepper", "No marquee"],
  },
  "industrial-premium": {
    name: text.siteTemplates.industrialPremium.name,
    tagline: text.siteTemplates.industrialPremium.usp,
    bullets: ["Bento grid hero", "Service list rows", "B2B timeline", "Split image footer"],
  },
};

export default function WebsiteTemplatesPage() {
  const base = templateRouteBase(usePathname() ?? "");
  return (
    <BookChrome>
      <section className="relative overflow-hidden bg-[var(--site-ink)] py-16 text-white sm:py-20">
        <div className="mkt-dot-grid opacity-30" />
        <div className="mkt-hero-glow left-1/4 top-0 h-48 w-48" />
        <div className={`${BOOK_SHELL} relative max-w-3xl`}>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[var(--site-accent)]">
            <Sparkles className="h-4 w-4" />
            {text.siteTemplates.previewBadge}
          </p>
          <h1 className="mt-4 font-[family-name:var(--font-sora)] text-4xl font-semibold leading-tight sm:text-5xl">
            {text.siteTemplates.pickerTitle}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-white/80">
            {text.siteTemplates.pickerSubtitle}
          </p>
          <p className="mt-3 text-sm text-white/55">{text.siteTemplates.compareNote}</p>
          <Link
            href="/book"
            className="mt-8 inline-flex rounded-lg border border-white/25 px-4 py-2 text-sm font-semibold text-white/90 hover:bg-white/10"
          >
            {text.siteTemplates.currentSite} →
          </Link>
        </div>
      </section>

      <section className="bg-[var(--site-warm)] py-14 sm:py-20">
        <div className={`${BOOK_SHELL} grid gap-8 lg:grid-cols-3`}>
          {TEMPLATE_OPTIONS.map((opt, i) => {
            const meta = TEMPLATE_COPY[opt.id];
            const thumb =
              i === 0
                ? MARKETING_PHOTOS.hero
                : MARKETING_PHOTOS.gallery[i] ?? MARKETING_PHOTOS.hero;
            return (
              <motion.article
                key={opt.id}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.6 }}
                whileHover={{ y: -8 }}
                className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image
                    src={thumb}
                    alt=""
                    width={MARKETING_IMAGE_SIZE}
                    height={MARKETING_IMAGE_SIZE}
                    unoptimized
                    className="h-full w-full object-cover transition duration-700 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--site-ink)] via-[var(--site-ink)]/40 to-transparent" />
                  <p className="absolute bottom-4 left-5 right-5 font-[family-name:var(--font-sora)] text-2xl font-semibold text-white">
                    {meta.name}
                  </p>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-sm leading-relaxed text-slate-600">{meta.tagline}</p>
                  <ul className="mt-4 space-y-1.5">
                    {meta.bullets.map((b) => (
                      <li key={b} className="text-xs font-semibold uppercase tracking-wide text-[var(--site-ink)]/70">
                        · {b}
                      </li>
                    ))}
                  </ul>
                  <a
                    href={opt.referenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--site-accent)]"
                  >
                    Like {opt.reference}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <Link
                    href={templatePath(opt.id, base)}
                    className="mkt-btn-shine mt-6 flex justify-center rounded-xl py-3.5 text-sm font-bold text-[var(--site-accent-ink)]"
                  >
                    {text.siteTemplates.viewTemplate}
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>
    </BookChrome>
  );
}