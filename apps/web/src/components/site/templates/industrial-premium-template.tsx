"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Container,
  HardHat,
  MapPin,
  Phone,
  Star,
  Truck,
  Warehouse,
} from "lucide-react";
import { useState } from "react";
import { BookChrome, BOOK_SHELL } from "@/components/book/book-chrome";
import { TemplatePreviewBar } from "@/components/site/templates/template-preview-bar";
import { TemplateReveal } from "@/components/site/templates/template-reveal";
import { TemplateStickyCta } from "@/components/site/templates/template-sticky-cta";
import {
  FAQS,
  LOCATIONS,
  MARKETING_IMAGE_SIZE,
  MARKETING_PHOTOS,
  PRICING_TIERS,
  SERVICES,
  SITE_PHONE,
  SITE_PHONE_TEL,
  WHAT_WE_PARK,
} from "@/lib/site-content";
import { text } from "@/constants/text";

const copy = text.siteTemplates.industrialPremium;

const CAP_ICONS = [Truck, HardHat, Container, Warehouse] as const;

const B2B_STEPS = [
  { title: "Scope assets", body: "Trucks, machines, acreage, or mixed staging." },
  { title: "Aligned quote", body: "Staff confirms pads, rates, and utilities." },
  { title: "Digital onboard", body: "Lease, COI, and ACH in the portal." },
  { title: "Operate 24/7", body: "Gate, billing, and add-on spaces online." },
] as const;

export function IndustrialPremiumTemplate() {
  const yard = LOCATIONS[0];
  const [faqOpen, setFaqOpen] = useState<number | null>(0);

  return (
    <>
      <TemplatePreviewBar activeId="industrial-premium" title={copy.name} />
      <BookChrome>
        <section className="border-b border-slate-200 bg-slate-50">
          <div className={`${BOOK_SHELL} py-8 sm:py-12 lg:py-14`}>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mkt-section-kicker"
            >
              {copy.uspBadge}
            </motion.p>

            <div className="mt-4 grid gap-3 sm:mt-6 sm:grid-cols-12 sm:grid-rows-[auto_auto] sm:gap-4 lg:grid-rows-2">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="order-1 flex flex-col justify-center rounded-2xl bg-[var(--site-ink)] p-5 text-white sm:order-2 sm:col-span-12 sm:p-6 lg:col-span-5 lg:row-span-1 lg:order-none"
              >
                <h1 className="mkt-hero-heading font-[family-name:var(--font-sora)] font-semibold leading-tight sm:text-3xl lg:text-[2rem] xl:text-4xl">
                  {copy.heroTitle}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
                  {copy.heroBody}
                </p>
                <div className="mt-5 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:flex-wrap">
                  <Link
                    href="/book/contact"
                    className="mkt-btn-shine mkt-touch-target inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-[var(--site-accent-ink)] sm:w-auto"
                  >
                    {text.siteTemplates.shared.getQuote}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href={SITE_PHONE_TEL}
                    className="mkt-touch-target inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/30 px-4 py-3 text-sm font-bold sm:w-auto"
                  >
                    <Phone className="h-4 w-4" />
                    {SITE_PHONE}
                  </a>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="order-2 min-w-0 overflow-hidden rounded-2xl sm:order-1 sm:col-span-12 lg:col-span-7 lg:row-span-2 lg:order-none"
              >
                <Image
                  src={MARKETING_PHOTOS.hero}
                  alt="Aerial yard"
                  width={MARKETING_IMAGE_SIZE}
                  height={MARKETING_IMAGE_SIZE}
                  unoptimized
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  className="aspect-[16/10] w-full max-w-full object-cover sm:aspect-[21/9] lg:aspect-auto lg:min-h-[320px] lg:w-full"
                  priority
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="order-3 grid grid-cols-2 gap-3 sm:col-span-12 lg:col-span-5 lg:order-none"
              >
                {MARKETING_PHOTOS.gallery.slice(0, 2).map((src) => (
                  <div key={src} className="overflow-hidden rounded-xl sm:rounded-2xl">
                    <Image
                      src={src}
                      alt=""
                      width={MARKETING_IMAGE_SIZE}
                      height={MARKETING_IMAGE_SIZE}
                      unoptimized
                      sizes="(min-width: 1024px) 20vw, 45vw"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                ))}
              </motion.div>
            </div>
          </div>
        </section>

        <section className="border-b border-slate-200 bg-white py-6 sm:py-8">
          <div className="mkt-hscroll-padding mkt-snap-x flex gap-3 overflow-x-auto pb-1 sm:gap-4 lg:flex-wrap lg:justify-center lg:overflow-visible">
            {WHAT_WE_PARK.map((item, i) => {
              const Icon = CAP_ICONS[i] ?? Truck;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06 }}
                  className="mkt-card-lift flex min-w-[min(72vw,240px)] shrink-0 snap-start flex-col rounded-xl border border-slate-200 bg-slate-50 p-4 sm:min-w-[200px] lg:min-w-0 lg:flex-1 lg:max-w-[220px]"
                >
                  <Icon className="h-5 w-5 text-[var(--site-accent)]" />
                  <p className="mt-2 text-sm font-bold text-[var(--site-ink)]">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.blurb}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section className="bg-white py-12 sm:py-20">
          <div className={BOOK_SHELL}>
            <TemplateReveal>
              <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold sm:text-3xl">
                {copy.servicesTitle}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
                Full-spectrum outdoor storage — one operator for every asset class you run.
              </p>
            </TemplateReveal>
            <ul className="mt-8 divide-y divide-slate-200 border-y border-slate-200 sm:mt-10">
              {SERVICES.map((svc, i) => (
                <TemplateReveal key={svc.slug} delay={i * 0.04}>
                  <li className="group border-l-4 border-transparent py-5 pl-3 transition hover:border-[var(--site-accent)] sm:py-6 sm:pl-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex gap-3 sm:gap-4">
                        <span className="font-[family-name:var(--font-sora)] text-2xl font-bold text-slate-200 sm:text-3xl">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-[var(--site-ink)] sm:text-lg">
                            {svc.title}
                            {"popular" in svc && svc.popular ? (
                              <span className="ml-2 text-[10px] font-bold uppercase text-[var(--site-accent)]">
                                Core
                              </span>
                            ) : null}
                          </h3>
                          <p className="mt-1 text-sm leading-relaxed text-slate-600">{svc.blurb}</p>
                        </div>
                      </div>
                      <Link
                        href="/book/services"
                        className="mkt-touch-target inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-bold text-[var(--site-ink)] sm:w-auto sm:border-0 sm:px-0"
                      >
                        Details
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </li>
                </TemplateReveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-[var(--site-warm)] py-12 sm:py-16">
          <div className={BOOK_SHELL}>
            <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold sm:text-3xl">
              Commercial onboarding
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {B2B_STEPS.map((step, i) => (
                <TemplateReveal key={step.title} delay={i * 0.06}>
                  <div className="relative h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--site-ink)] text-xs font-bold text-[var(--site-accent)]">
                      {i + 1}
                    </span>
                    <p className="mt-4 text-sm font-bold text-[var(--site-ink)]">{step.title}</p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>
                  </div>
                </TemplateReveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--site-ink)] py-12 text-white sm:py-16">
          <div className={`${BOOK_SHELL} flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-12`}>
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="flex items-center justify-center gap-3 lg:justify-start"
            >
              <Star className="h-10 w-10 fill-[var(--site-accent)] text-[var(--site-accent)] sm:h-12 sm:w-12" />
              <div>
                <p className="font-[family-name:var(--font-sora)] text-5xl font-bold leading-none sm:text-6xl">
                  5.0
                </p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 sm:text-xs">
                  Review layout
                </p>
              </div>
            </motion.div>
            <TemplateReveal className="flex-1 text-center lg:text-left">
              <p className="text-lg leading-relaxed text-white/85 sm:text-xl lg:text-2xl">
                “One yard for trucks, iron, and staging — presented like a top Phoenix industrial
                shop.”
              </p>
              <p className="mt-4 text-xs font-bold uppercase tracking-wide text-white/45 sm:text-sm">
                Commercial client · sample
              </p>
            </TemplateReveal>
          </div>
        </section>

        <section className="w-full max-w-full overflow-hidden bg-white">
          <div className="overflow-hidden lg:hidden">
            <Image
              src={MARKETING_PHOTOS.gallery[2]}
              alt="Yard"
              width={MARKETING_IMAGE_SIZE}
              height={MARKETING_IMAGE_SIZE}
              unoptimized
              sizes="100vw"
              className="aspect-[16/10] w-full max-w-full object-cover"
            />
          </div>
          <div
            className={`${BOOK_SHELL} grid min-w-0 gap-8 py-10 sm:py-14 lg:grid-cols-2 lg:items-stretch lg:gap-0 lg:py-0`}
          >
            <div className="relative hidden min-h-[420px] min-w-0 overflow-hidden lg:block">
              <Image
                src={MARKETING_PHOTOS.gallery[2]}
                alt="Yard"
                width={MARKETING_IMAGE_SIZE}
                height={MARKETING_IMAGE_SIZE}
                unoptimized
                sizes="50vw"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
            <div className="flex min-w-0 flex-col justify-center lg:px-10 lg:py-14 xl:px-14">
            <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold sm:text-3xl">
              {text.siteTemplates.shared.pricing}
            </h2>
            <div className="mt-6 space-y-4">
              {PRICING_TIERS.map((tier, i) => (
                <TemplateReveal key={tier.title} delay={i * 0.08}>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                    <p className="font-semibold text-[var(--site-ink)]">{tier.title}</p>
                    <p className="text-sm text-slate-600">{tier.size}</p>
                    <ul className="mt-3 space-y-1.5">
                      {tier.items.slice(0, 3).map((line) => (
                        <li key={line} className="flex gap-2 text-xs text-slate-700 sm:text-sm">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--site-accent)]" />
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                </TemplateReveal>
              ))}
            </div>
            {yard ? (
              <p className="mt-6 flex items-start gap-2 text-sm text-slate-600">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--site-accent)]" />
                <a href={yard.maps} className="font-medium hover:underline">
                  {yard.address}
                </a>
              </p>
            ) : null}
            <Link
              href="/book/spots"
              className="mkt-touch-target mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--site-ink)] px-6 py-3 text-sm font-bold text-white sm:w-fit"
            >
              {text.siteTemplates.shared.bookCta}
              <ArrowRight className="h-4 w-4" />
            </Link>
            </div>
          </div>
        </section>

        <section className="bg-slate-50 py-10 sm:py-12">
          <div className={BOOK_SHELL}>
            <h2 className="mb-6 font-[family-name:var(--font-sora)] text-xl font-semibold sm:text-2xl">
              {text.siteTemplates.shared.faq}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              {FAQS.map((item, i) => {
                const open = faqOpen === i;
                return (
                  <li
                    key={item.q}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white sm:min-h-[88px]"
                  >
                    <button
                      type="button"
                      className="mkt-touch-target flex w-full items-start justify-between gap-2 px-4 py-4 text-left"
                      onClick={() => setFaqOpen(open ? null : i)}
                    >
                      <span className="text-sm font-semibold text-[var(--site-ink)]">{item.q}</span>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 text-[var(--site-accent)] transition ${open ? "rotate-90" : ""}`}
                      />
                    </button>
                    <motion.div
                      initial={false}
                      animate={{ height: open ? "auto" : 0 }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-4 text-sm text-slate-600">{item.a}</p>
                    </motion.div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white px-4 py-10 text-center sm:py-12">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--site-accent)]">
            {copy.uspBadge}
          </p>
          <Link
            href="/book/contact"
            className="mkt-touch-target mt-5 inline-flex w-full max-w-md items-center justify-center gap-2 rounded-xl bg-[var(--site-ink)] px-6 py-3.5 text-sm font-bold text-white sm:w-auto"
          >
            {text.siteTemplates.shared.getQuote}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <div className="h-24 sm:h-0" aria-hidden />
        <TemplateStickyCta />
      </BookChrome>
    </>
  );
}