"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronRight,
  FileText,
  KeyRound,
  LayoutDashboard,
  Phone,
  Shield,
  Star,
  Wallet,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { BookChrome, BOOK_SHELL } from "@/components/book/book-chrome";
import { TemplatePreviewBar } from "@/components/site/templates/template-preview-bar";
import { TemplateReveal } from "@/components/site/templates/template-reveal";
import { TemplateStickyCta } from "@/components/site/templates/template-sticky-cta";
import { useTemplateLg } from "@/components/site/templates/use-template-lg";
import {
  FAQS,
  LOCATIONS,
  MARKETING_IMAGE_SIZE,
  MARKETING_PHOTOS,
  PRICING_TIERS,
  SITE_PHONE,
  SITE_PHONE_TEL,
} from "@/lib/site-content";
import { text } from "@/constants/text";

const copy = text.siteTemplates.secureYard;

const COMPARE = [
  { us: "Live spot counts on the website", them: "Call and hope they answer" },
  { us: "Digital lease + customer portal", them: "Paper packets & email chains" },
  { us: "Pay invoices online", them: "Checks & manual follow-up" },
  { us: "Private gate code in your account", them: "Shared codes & confusion" },
] as const;

const PORTAL_TILES = [
  { icon: LayoutDashboard, label: "Dashboard", hint: "Spaces & billing at a glance" },
  { icon: Wallet, label: "Invoices", hint: "Pay without mailing checks" },
  { icon: FileText, label: "Documents", hint: "Lease & COI on file" },
  { icon: KeyRound, label: "Gate", hint: "Your code, not a shared list" },
] as const;

const DIGITAL_FLOW = [
  "Browse live inventory",
  "Sign lease online",
  "Pay in portal",
  "Access gate code",
] as const;

const REVIEWS = [
  "I could see availability before I drove to Elwood.",
  "Invoices and gate code in one place — no more email chains.",
  "Signed the lease on my phone the same day I booked.",
] as const;

function PortalMock() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto w-full max-w-[min(100%,320px)] sm:max-w-[300px]"
    >
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="overflow-hidden rounded-[1.75rem] border-[6px] border-[var(--site-ink)] bg-[var(--site-ink)] shadow-2xl sm:border-8 sm:rounded-[2rem]"
      >
        <div className="bg-[var(--site-ink)] py-2 text-center text-[9px] font-bold uppercase tracking-widest text-white/45">
          Tenant portal
        </div>
        <div className="space-y-2.5 bg-slate-100 p-3 sm:p-3.5">
          <div className="rounded-xl bg-white p-3 shadow-sm">
            <p className="text-[9px] font-bold uppercase text-slate-500">925 Elwood</p>
            <p className="text-sm font-semibold text-[var(--site-ink)]">Space active</p>
            <p className="mt-1 text-[10px] text-emerald-700">Gate enabled</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PORTAL_TILES.map((t) => (
              <div
                key={t.label}
                className="flex flex-col items-center rounded-lg bg-white py-2.5 text-[9px] font-bold text-[var(--site-ink)]"
              >
                <t.icon className="mb-0.5 h-4 w-4 text-[var(--site-accent)]" />
                {t.label}
              </div>
            ))}
          </div>
          <div className="rounded-lg bg-[var(--site-accent)] py-2.5 text-center text-[10px] font-bold text-[var(--site-accent-ink)]">
            Pay open invoice
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function SecureYardTemplate() {
  const yard = LOCATIONS[0];
  const [faqOpen, setFaqOpen] = useState(0);
  const lg = useTemplateLg();
  const splitRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: splitRef,
    offset: ["start end", "end start"],
  });
  const phoneRotate = useTransform(scrollYProgress, [0, 0.5, 1], [-2, 0, 3]);

  return (
    <>
      <TemplatePreviewBar activeId="secure-yard" title={copy.name} />
      <BookChrome>
        <section className="relative overflow-hidden border-b border-slate-200 bg-white">
          <div className="mkt-dot-grid mkt-dot-grid-ink pointer-events-none absolute inset-0" />
          <div
            ref={splitRef}
            className={`${BOOK_SHELL} relative grid items-center gap-8 py-10 sm:gap-10 sm:py-14 lg:min-h-[min(88vh,900px)] lg:grid-cols-2 lg:gap-16 lg:py-16`}
          >
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7 }}
              className="order-2 lg:order-1"
            >
              <p className="mkt-section-kicker">{copy.uspBadge}</p>
              <h1 className="mkt-hero-heading mt-3 font-[family-name:var(--font-sora)] font-semibold leading-[1.08] text-[var(--site-ink)] sm:mt-4 sm:text-5xl lg:text-[3.25rem]">
                {copy.heroTitle}{" "}
                <span className="text-[var(--site-accent)]">{copy.heroHighlight}</span>
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-600 sm:mt-5 sm:text-lg">
                {copy.heroBody}
              </p>

              <div className="mt-6 flex flex-wrap gap-2 sm:mt-8">
                {(
                  [
                    [copy.stat4, copy.stat4Label],
                    [copy.stat2, copy.stat2Label],
                    [copy.stat3, copy.stat3Label],
                    [copy.stat1, copy.stat1Label],
                  ] as const
                ).map(([v, l]) => (
                  <span
                    key={l}
                    className="rounded-full border border-slate-200 bg-[var(--site-warm)] px-3 py-1.5 text-[11px] font-bold text-[var(--site-ink)] sm:px-4 sm:py-2 sm:text-xs"
                  >
                    <span className="text-[var(--site-accent)]">{v}</span>
                    <span className="text-slate-500"> · </span>
                    {l}
                  </span>
                ))}
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap">
                <Link
                  href="/book/spots"
                  className="mkt-btn-shine mkt-touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold text-[var(--site-accent-ink)] sm:w-auto"
                >
                  See live spots
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={SITE_PHONE_TEL}
                  className="mkt-touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--site-ink)] px-6 py-3 text-sm font-bold sm:w-auto"
                >
                  <Phone className="h-4 w-4 shrink-0" />
                  <span className="truncate">{SITE_PHONE}</span>
                </a>
              </div>
            </motion.div>

            <motion.div
              style={{ rotate: lg ? phoneRotate : 0 }}
              className="relative order-1 flex justify-center lg:order-2 lg:justify-end lg:pl-8"
            >
              <div className="absolute inset-0 -z-10 m-auto h-40 w-40 rounded-full bg-[var(--site-accent)]/25 blur-3xl sm:h-48 sm:w-48" />
              <PortalMock />
            </motion.div>
          </div>
        </section>

        <section className="bg-[var(--site-accent)] px-4 py-10 sm:py-14">
          <div className={BOOK_SHELL}>
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="text-center text-xs font-bold uppercase tracking-widest text-[var(--site-accent-ink)]/85 sm:text-sm"
            >
              Phoenix Storage vs. typical lots
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mx-auto mt-6 max-w-3xl overflow-hidden rounded-2xl bg-white shadow-xl sm:mt-8"
            >
              <div className="hidden bg-[var(--site-ink)] px-4 py-3 text-xs font-bold uppercase tracking-wide text-white sm:grid sm:grid-cols-2">
                <span>Phoenix Storage</span>
                <span className="text-white/60">Typical lot</span>
              </div>
              {COMPARE.map((row, i) => (
                <motion.div
                  key={row.us}
                  initial={{ opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="border-b border-slate-100 last:border-0"
                >
                  <div className="flex items-center gap-2 bg-[var(--site-warm)] px-4 py-3 text-sm font-semibold text-[var(--site-ink)] sm:hidden">
                    <Check className="h-4 w-4 text-emerald-600" />
                    {row.us}
                  </div>
                  <p className="px-4 pb-3 text-xs text-slate-500 sm:hidden">{row.them}</p>
                  <div className="hidden sm:grid sm:grid-cols-2">
                    <span className="flex items-center gap-2 bg-[var(--site-warm)] px-5 py-4 text-sm font-semibold">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                      {row.us}
                    </span>
                    <span className="flex items-center gap-2 px-5 py-4 text-sm text-slate-500">
                      <X className="h-4 w-4 shrink-0 text-rose-500" />
                      {row.them}
                    </span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        <section className="bg-white py-12 sm:py-16">
          <div className={BOOK_SHELL}>
            <TemplateReveal>
              <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[var(--site-ink)] sm:text-3xl">
                Everything in one portal
              </h2>
              <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
                The USP of this layout — tenants run the yard from their phone.
              </p>
            </TemplateReveal>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
              {PORTAL_TILES.map((tile, i) => (
                <TemplateReveal key={tile.label} delay={i * 0.06}>
                  <motion.div
                    whileHover={{ y: -4 }}
                    className="mkt-card-lift h-full rounded-2xl border border-slate-200 bg-[var(--site-warm)]/50 p-5"
                  >
                    <tile.icon className="h-7 w-7 text-[var(--site-accent)]" />
                    <p className="mt-3 font-semibold text-[var(--site-ink)]">{tile.label}</p>
                    <p className="mt-1 text-sm text-slate-600">{tile.hint}</p>
                  </motion.div>
                </TemplateReveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--site-warm)] py-12 sm:py-20">
          <div className={BOOK_SHELL}>
            <TemplateReveal>
              <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold sm:text-3xl">
                Your account, end to end
              </h2>
            </TemplateReveal>
            <div
              className="mt-8 hidden gap-4 sm:grid sm:grid-cols-2 xl:grid-cols-4"
              role="list"
            >
              {DIGITAL_FLOW.map((step, i) => (
                <TemplateReveal key={step} delay={i * 0.06} className="min-w-0 h-full">
                  <div
                    role="listitem"
                    className="flex h-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:gap-4 sm:p-5"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--site-ink)] text-sm font-bold text-[var(--site-accent)]">
                      {i + 1}
                    </span>
                    <p className="min-w-0 flex-1 pt-1.5 text-sm font-semibold leading-snug text-[var(--site-ink)]">
                      {step}
                    </p>
                  </div>
                </TemplateReveal>
              ))}
            </div>
            <ol className="mt-8 space-y-3 md:hidden">
              {DIGITAL_FLOW.map((step, i) => (
                <li
                  key={step}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--site-ink)] text-xs font-bold text-[var(--site-accent)]">
                    {i + 1}
                  </span>
                  <span className="text-sm font-medium">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="w-full max-w-full overflow-hidden bg-white py-12 sm:py-20">
          <div
            className={`${BOOK_SHELL} grid min-w-0 items-center gap-10 lg:grid-cols-2 lg:gap-14`}
          >
            <TemplateReveal className="order-2 min-w-0 lg:order-1">
              <blockquote className="border-l-4 border-[var(--site-accent)] pl-5 sm:pl-6">
                <p className="font-[family-name:var(--font-sora)] text-xl font-semibold leading-snug text-[var(--site-ink)] sm:text-2xl lg:text-3xl">
                  “I knew spots were open before I drove to Elwood. The portal beat every other
                  yard’s phone tag.”
                </p>
                <footer className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500 sm:text-sm">
                  Fleet operator · sample quote
                </footer>
              </blockquote>
            </TemplateReveal>
            <TemplateReveal delay={0.08} className="order-1 min-w-0 lg:order-2">
              <motion.div
                whileHover={{ scale: 1.01 }}
                className="max-w-full overflow-hidden rounded-2xl shadow-lg sm:rounded-3xl"
              >
                <Image
                  src={MARKETING_PHOTOS.hero}
                  alt="Yard at 925 Elwood"
                  width={MARKETING_IMAGE_SIZE}
                  height={MARKETING_IMAGE_SIZE}
                  unoptimized
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="aspect-[4/3] w-full object-cover sm:aspect-[5/4]"
                />
              </motion.div>
            </TemplateReveal>
          </div>

          <div className="mkt-hscroll-padding mkt-snap-x mt-12 flex gap-3 overflow-x-auto pb-2 sm:mt-14 lg:hidden">
            {REVIEWS.map((line) => (
              <p
                key={line}
                className="mkt-card-lift flex min-w-[min(85vw,280px)] shrink-0 snap-start flex-col gap-2 rounded-xl border border-slate-200 bg-[var(--site-warm)] p-4 text-sm text-slate-700"
              >
                <Star className="h-4 w-4 fill-[var(--site-accent)] text-[var(--site-accent)]" />
                {line}
              </p>
            ))}
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white py-12 sm:py-16">
          <div className={BOOK_SHELL}>
            <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold sm:text-3xl">
              {text.siteTemplates.shared.pricing}
            </h2>
            <div className="mt-8 grid gap-0 overflow-hidden rounded-2xl border border-slate-200 lg:grid-cols-2">
              {PRICING_TIERS.map((tier, i) => (
                <TemplateReveal key={tier.title} delay={i * 0.08}>
                  <div
                    className={`p-6 sm:p-8 ${
                      i === 0
                        ? "bg-[var(--site-ink)] text-white lg:border-r border-slate-200"
                        : "border-t border-slate-200 bg-[var(--site-warm)] lg:border-t-0"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xl font-semibold">{tier.title}</h3>
                      {i === 0 ? (
                        <Shield className="h-5 w-5 shrink-0 text-[var(--site-accent)]" />
                      ) : null}
                    </div>
                    <p className={`mt-1 text-sm ${i === 0 ? "text-white/70" : "text-slate-600"}`}>
                      {tier.size}
                    </p>
                    <ul className="mt-5 space-y-2.5 text-sm">
                      {tier.items.map((line) => (
                        <li key={line} className="flex gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--site-accent)]" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/book/spots"
                      className={`mkt-touch-target mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold sm:w-auto ${
                        i === 0
                          ? "mkt-btn-shine text-[var(--site-accent-ink)]"
                          : "bg-[var(--site-ink)] text-white"
                      }`}
                    >
                      {text.siteTemplates.shared.bookCta}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </TemplateReveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--site-warm)] py-12 sm:py-16">
          <div className={`${BOOK_SHELL} mx-auto max-w-2xl`}>
            <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold sm:text-3xl">
              {text.siteTemplates.shared.faq}
            </h2>
            <ul className="mt-6 space-y-2 sm:mt-8">
              {FAQS.map((item, i) => {
                const open = faqOpen === i;
                return (
                  <li key={item.q} className="overflow-hidden rounded-xl bg-white shadow-sm">
                    <button
                      type="button"
                      className="mkt-touch-target flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
                      onClick={() => setFaqOpen(open ? -1 : i)}
                    >
                      <span className="text-sm font-semibold text-[var(--site-ink)] sm:text-base">
                        {item.q}
                      </span>
                      <ChevronRight
                        className={`h-5 w-5 shrink-0 text-[var(--site-accent)] transition ${open ? "rotate-90" : ""}`}
                      />
                    </button>
                    <motion.div
                      initial={false}
                      animate={{ height: open ? "auto" : 0 }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-4 text-sm leading-relaxed text-slate-600 sm:px-5">
                        {item.a}
                      </p>
                    </motion.div>
                  </li>
                );
              })}
            </ul>
            {yard ? (
              <p className="mt-6 text-center text-sm text-slate-600">{yard.address}</p>
            ) : null}
          </div>
        </section>

        <section className="bg-[var(--site-ink)] px-4 py-12 text-center text-white sm:py-14">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--site-accent)] sm:text-sm">
            {copy.uspBadge}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm text-white/75 sm:text-base">
            Digital control from first click to gate code.
          </p>
          <Link
            href="/book/spots"
            className="mkt-btn-shine mkt-touch-target mt-6 inline-flex w-full max-w-sm items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-sm font-bold text-[var(--site-accent-ink)] sm:w-auto"
          >
            See live spots
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <div className="h-24 sm:h-0" aria-hidden />
        <TemplateStickyCta />
      </BookChrome>
    </>
  );
}