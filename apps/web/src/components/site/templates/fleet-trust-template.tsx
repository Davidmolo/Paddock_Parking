"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  Check,
  Clock,
  Fence,
  MapPin,
  Phone,
  Shield,
  Truck,
} from "lucide-react";
import { useRef } from "react";
import { BookChrome, BOOK_SHELL } from "@/components/book/book-chrome";
import { TemplatePreviewBar } from "@/components/site/templates/template-preview-bar";
import { TemplateReveal, TemplateSectionHead } from "@/components/site/templates/template-reveal";
import { TemplateStickyCta } from "@/components/site/templates/template-sticky-cta";
import {
  FAQS,
  LOCATIONS,
  MARKETING_IMAGE_SIZE,
  MARKETING_PHOTOS,
  PRICING_TIERS,
  SITE_PHONE,
  SITE_PHONE_TEL,
  WHAT_WE_PARK,
} from "@/lib/site-content";
import { text } from "@/constants/text";

const copy = text.siteTemplates.fleetTrust;

const HERO_STATS = [
  { value: "24/7", label: "Gated access" },
  { value: "MTM", label: "Month-to-month" },
  { value: "I-10", label: "Freight corridor" },
  { value: "100%", label: "Digital lease" },
] as const;

const PROCESS = [
  "Choose your space online",
  "Sign the lease digitally",
  "Pay your first invoice",
  "Gate code in your portal",
] as const;

export function FleetTrustTemplate() {
  const yard = LOCATIONS[0];
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const marquee = [...copy.marquee, ...copy.marquee];

  return (
    <>
      <TemplatePreviewBar activeId="fleet-trust" title={copy.name} />
      <BookChrome>
        <section
          ref={heroRef}
          className="relative min-h-[92vh] overflow-hidden bg-[var(--site-ink)] text-white"
        >
          <div className="mkt-dot-grid" />
          <div className="mkt-hero-glow left-[10%] top-[20%] h-64 w-64" />
          <div className="mkt-hero-glow right-[5%] bottom-[10%] h-72 w-72 opacity-60" />
          <motion.div className="absolute inset-0" style={{ y: imageY }}>
            <Image
              src={MARKETING_PHOTOS.hero}
              alt=""
              width={MARKETING_IMAGE_SIZE}
              height={MARKETING_IMAGE_SIZE}
              unoptimized
              className="h-[115%] w-full object-cover opacity-40"
              priority
            />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-b from-[var(--site-ink)]/30 via-[var(--site-ink)]/85 to-[var(--site-ink)]" />

          <div className={`${BOOK_SHELL} relative flex min-h-[92vh] flex-col justify-center pb-32 pt-20`}>
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-4xl text-center"
            >
              <span className="mkt-glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-white/90">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--site-accent)]" />
                {copy.uspBadge}
              </span>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.28em] text-[var(--site-accent)]">
                {copy.heroKicker}
              </p>
              <h1 className="mt-4 font-[family-name:var(--font-sora)] text-[2.75rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.25rem]">
                {copy.heroTitle}
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/80 sm:text-xl">
                {copy.heroBody}
              </p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/book/spots"
                  className="mkt-btn-shine inline-flex items-center gap-2 rounded-xl px-8 py-4 text-base font-bold text-[var(--site-accent-ink)] shadow-lg shadow-black/20"
                >
                  {text.siteTemplates.shared.bookCta}
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <a
                  href={SITE_PHONE_TEL}
                  className="mkt-glass inline-flex items-center gap-2 rounded-xl px-8 py-4 text-base font-bold text-white"
                >
                  <Phone className="h-5 w-5" />
                  {SITE_PHONE}
                </a>
              </div>
            </motion.div>
          </div>
        </section>

        <section className={`relative z-10 ${BOOK_SHELL} -mt-24 pb-8`}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {HERO_STATS.map((stat, i) => (
              <TemplateReveal key={stat.label} delay={i * 0.08}>
                <div className="mkt-glass-light mkt-card-lift rounded-2xl px-6 py-7 text-center shadow-lg">
                  <p className="font-[family-name:var(--font-sora)] text-4xl font-bold text-[var(--site-accent)]">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-600">
                    {stat.label}
                  </p>
                </div>
              </TemplateReveal>
            ))}
          </div>
        </section>

        <div className="overflow-hidden border-y border-[var(--site-ink)]/10 bg-[var(--site-ink)] py-3.5 text-white">
          <div className="marketing-marquee-track gap-12 text-sm font-bold uppercase tracking-widest text-white/75">
            {marquee.map((item, i) => (
              <span key={`${item}-${i}`} className="flex shrink-0 items-center gap-12">
                <Shield className="h-4 w-4 text-[var(--site-accent)]" />
                {item}
              </span>
            ))}
          </div>
        </div>

        <section className="bg-white py-20 sm:py-24">
          <div className={BOOK_SHELL}>
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <TemplateReveal>
                <TemplateSectionHead
                  kicker="Why Phoenix Storage"
                  title="Built for fleets that can't afford downtime"
                  body="A gated outdoor yard on Elwood — perimeter fence, automated gate, and room for the rigs you run every day. No gimmicks, no cluttered maps on the public site."
                />
                <ul className="mt-8 space-y-4">
                  {[
                    { icon: Fence, t: "Fully fenced & gated outdoor storage" },
                    { icon: Clock, t: "24/7 access with your private gate code" },
                    { icon: Truck, t: "Trucks, trailers, equipment & RVs welcome" },
                    { icon: MapPin, t: "925 Elwood — minutes to I-10 & I-17" },
                  ].map((row) => (
                    <li key={row.t} className="flex gap-3 text-slate-700">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--site-warm)] text-[var(--site-accent)]">
                        <row.icon className="h-5 w-5" />
                      </span>
                      <span className="pt-2 text-base font-medium">{row.t}</span>
                    </li>
                  ))}
                </ul>
              </TemplateReveal>
              <TemplateReveal delay={0.12}>
                <div className="relative">
                  <div className="mkt-float overflow-hidden rounded-3xl border border-slate-200 shadow-2xl">
                    <Image
                      src={MARKETING_PHOTOS.gallery[1]}
                      alt="Aerial yard view"
                      width={MARKETING_IMAGE_SIZE}
                      height={MARKETING_IMAGE_SIZE}
                      unoptimized
                      className="aspect-[4/5] w-full object-cover"
                    />
                  </div>
                  <div className="mkt-float-delayed absolute -bottom-6 -left-4 w-[55%] overflow-hidden rounded-2xl border-4 border-white shadow-xl sm:-left-8">
                    <Image
                      src={MARKETING_PHOTOS.gallery[0]}
                      alt="Lot detail"
                      width={MARKETING_IMAGE_SIZE}
                      height={MARKETING_IMAGE_SIZE}
                      unoptimized
                      className="aspect-video w-full object-cover"
                    />
                  </div>
                </div>
              </TemplateReveal>
            </div>
          </div>
        </section>

        <section className="bg-[var(--site-warm)] py-20">
          <div className={BOOK_SHELL}>
            <TemplateReveal>
              <TemplateSectionHead
                kicker="What we store"
                title="One yard, every rig you run"
                body="Outdoor storage categories — sized for commercial operators, not residential driveways."
                align="center"
              />
            </TemplateReveal>
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {WHAT_WE_PARK.map((card, i) => (
                <TemplateReveal key={card.title} delay={i * 0.06}>
                  <article className="mkt-card-lift group h-full rounded-2xl border border-slate-200/80 bg-white p-6">
                    <p className="text-4xl font-bold text-[var(--site-ink)]/10">0{i + 1}</p>
                    <h3 className="mt-2 text-lg font-semibold text-[var(--site-ink)] group-hover:text-[var(--site-accent)]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.blurb}</p>
                  </article>
                </TemplateReveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--site-ink)] py-20 text-white">
          <div className={BOOK_SHELL}>
            <TemplateReveal>
              <TemplateSectionHead
                kicker="How it works"
                title="From signup to gate code — fully online"
                dark
                align="center"
              />
            </TemplateReveal>
            <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS.map((step, i) => (
                <TemplateReveal key={step} delay={i * 0.08}>
                  <li className="mkt-glass relative rounded-2xl p-6">
                    <span className="font-[family-name:var(--font-sora)] text-5xl font-bold text-[var(--site-accent)]/30">
                      {i + 1}
                    </span>
                    <p className="mt-3 text-base font-semibold leading-snug">{step}</p>
                  </li>
                </TemplateReveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-white py-20">
          <div className={BOOK_SHELL}>
            <TemplateReveal>
              <TemplateSectionHead kicker="Rates" title={text.siteTemplates.shared.pricing} />
            </TemplateReveal>
            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              {PRICING_TIERS.map((tier, i) => (
                <TemplateReveal key={tier.title} delay={i * 0.1}>
                  <div
                    className={`mkt-card-lift rounded-3xl border p-8 ${
                      i === 0
                        ? "border-[var(--site-accent)] bg-gradient-to-br from-[var(--site-warm)] to-white"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <h3 className="text-2xl font-semibold text-[var(--site-ink)]">{tier.title}</h3>
                    <p className="mt-1 text-slate-600">{tier.size}</p>
                    <ul className="mt-6 space-y-3">
                      {tier.items.map((line) => (
                        <li key={line} className="flex gap-2 text-sm text-slate-700">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--site-accent)]" />
                          {line}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/book/spots"
                      className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[var(--site-ink)] px-5 py-3 text-sm font-bold text-white"
                    >
                      {text.siteTemplates.shared.bookCta}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </TemplateReveal>
              ))}
            </div>
            {yard ? (
              <p className="mt-8 text-center text-sm text-slate-500">{yard.address}</p>
            ) : null}
          </div>
        </section>

        <section className="bg-[var(--site-warm)] py-16">
          <div className={`${BOOK_SHELL} max-w-3xl`}>
            <TemplateSectionHead kicker="FAQ" title="Straight answers" align="center" />
            <ul className="mt-10 space-y-3">
              {FAQS.map((item, i) => (
                <TemplateReveal key={item.q} delay={i * 0.05}>
                  <li className="rounded-2xl border border-slate-200 bg-white px-6 py-5">
                    <p className="font-semibold text-[var(--site-ink)]">{item.q}</p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
                  </li>
                </TemplateReveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[var(--site-ink)] py-20 text-white">
          <div className="mkt-dot-grid opacity-20" />
          <div className={`${BOOK_SHELL} relative text-center`}>
            <h2 className="font-[family-name:var(--font-sora)] text-3xl font-semibold sm:text-4xl">
              Reserve your spot at 925 Elwood
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-white/75">
              Professional outdoor storage — compete with the best yards in Phoenix.
            </p>
            <Link
              href="/book/spots"
              className="mkt-btn-shine mt-8 inline-flex items-center gap-2 rounded-xl px-10 py-4 text-base font-bold text-[var(--site-accent-ink)]"
            >
              {text.siteTemplates.shared.bookCta}
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </section>

        <div className="h-20 sm:h-0" aria-hidden />
        <TemplateStickyCta />
      </BookChrome>
    </>
  );
}