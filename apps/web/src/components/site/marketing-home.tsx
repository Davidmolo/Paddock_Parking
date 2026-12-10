"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Phone } from "lucide-react";
import {
  BookChrome,
  BOOK_PANEL,
  BOOK_SHELL,
} from "@/components/book/book-chrome";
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
import { cn } from "@/lib/utils";

/** Phoenix Storage Yards marketing home — Elwood 925, distinct from Paddock. */
export function MarketingHome() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const yard = LOCATIONS[0];

  return (
    <BookChrome>
      <section className="border-b border-slate-200/80 bg-[var(--site-warm)]">
        <div className={`${BOOK_SHELL} grid gap-10 py-14 lg:grid-cols-2 lg:items-center lg:py-20`}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--site-accent)]">
              Phoenix Storage Yards
            </p>
            <h1 className="mt-4 font-[family-name:var(--font-sora)] text-4xl font-semibold leading-[1.12] tracking-tight text-[var(--site-ink)] sm:text-5xl">
              Gated outdoor storage at{" "}
              <span className="text-[var(--site-accent)]">925 Elwood</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
              Trucks, trailers, and contractor equipment on a secure Phoenix
              yard. Book online — live spot counts, no yard maps on the public
              site.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-slate-600">
              {[
                "Month-to-month leasing",
                "24/7 gated access",
                "Digital sign & pay",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-[var(--site-accent)]" />
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/book/spots"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--site-accent)] px-6 py-3.5 text-sm font-bold text-[var(--site-accent-ink)] shadow-sm"
              >
                Book Now
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={SITE_PHONE_TEL}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-[var(--site-ink)]"
              >
                <Phone className="h-4 w-4" />
                {SITE_PHONE}
              </a>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 shadow-lg">
            <Image
              src={MARKETING_PHOTOS.hero}
              alt="Gated outdoor storage yard at 925 East Elwood Street, Phoenix"
              width={MARKETING_IMAGE_SIZE}
              height={MARKETING_IMAGE_SIZE}
              sizes="(min-width: 1024px) 520px, (min-width: 640px) 45vw, 92vw"
              unoptimized
              className="h-auto w-full object-cover"
              priority
            />
          </div>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-14">
        <div className={`${BOOK_SHELL} grid gap-4 sm:grid-cols-2 lg:grid-cols-4`}>
          {MARKETING_PHOTOS.gallery.map((src) => (
            <div
              key={src}
              className="overflow-hidden rounded-xl border border-slate-100"
            >
              <Image
                src={src}
                alt="Aerial view of Phoenix Storage Yards at 925 Elwood"
                width={MARKETING_IMAGE_SIZE}
                height={MARKETING_IMAGE_SIZE}
                sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 42vw"
                unoptimized
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[var(--site-warm)] py-14 sm:py-16 lg:py-20">
        <div className={BOOK_SHELL}>
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[var(--site-ink)] sm:text-3xl">
            Built for working fleets
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-[var(--muted)]">
            A straightforward outdoor yard — perimeter fencing, automated gate,
            and room for the rigs you run every day.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                t: "Secure & gated",
                d: "Controlled entry with fencing suited to commercial storage.",
              },
              {
                t: "Book online",
                d: "See what’s open, submit your lease, and pay without a phone tag marathon.",
              },
              {
                t: "Tenant portal",
                d: "Invoices, agreements, and onboarding live in your customer portal.",
              },
            ].map((c) => (
              <div
                key={c.t}
                className={BOOK_PANEL}
              >
                <h3 className="font-semibold text-[var(--site-ink)]">{c.t}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                  {c.d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className={BOOK_SHELL}>
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[var(--site-ink)] sm:text-3xl">
            What we store
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {WHAT_WE_PARK.map((item) => (
              <Link
                key={item.title}
                href="/book/services"
                className="rounded-xl border border-slate-100 bg-slate-50/50 p-6 transition hover:border-[var(--site-accent)]/40"
              >
                <h3 className="font-semibold text-[var(--site-ink)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.blurb}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[var(--site-warm)] py-16">
        <div className={BOOK_SHELL}>
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[var(--site-ink)] sm:text-3xl">
            Simple options
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.title}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-6"
              >
                <h3 className="font-semibold text-[var(--site-ink)]">
                  {tier.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">{tier.size}</p>
                <p className="mt-3 text-sm font-semibold text-[var(--site-accent)]">
                  See live availability
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
                  {tier.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--site-accent)]" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/book/spots"
                  className="mt-6 inline-flex justify-center rounded-lg bg-[var(--site-ink)] px-4 py-2.5 text-sm font-bold text-white"
                >
                  Book Now
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {yard ? (
      <section className="bg-[var(--surface)] py-14 sm:py-16">
        <div className={BOOK_SHELL}>
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[var(--site-ink)] sm:text-3xl">
            Our yard
            </h2>
            <div className="mx-auto mt-8 max-w-xl">
            <article className={BOOK_PANEL}>
              <h3 className="text-lg font-semibold text-[var(--site-ink)]">
                {yard.name}
              </h3>
              <p className="text-sm font-medium text-slate-600">
                {yard.fullName}
              </p>
              <p className="mt-2 text-sm text-slate-600">{yard.address}</p>
              <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
                <a
                  href={yard.maps}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--site-accent)]"
                >
                  Get directions
                </a>
                <Link href={`/book/${yard.id}`} className="text-[var(--site-ink)]">
                  Book this yard →
                </Link>
              </div>
            </article>
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-[var(--site-warm)] py-16">
        <div className={`${BOOK_SHELL} max-w-3xl`}>
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[var(--site-ink)] sm:text-3xl">
            Questions
          </h2>
          <div className="mt-8 space-y-2">
            {FAQS.map((faq, i) => {
              const open = openFaq === i;
              return (
                <div
                  key={faq.q}
                  className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--site-ink)]"
                    onClick={() => setOpenFaq(open ? null : i)}
                  >
                    {faq.q}
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 transition",
                        open && "rotate-180",
                      )}
                    />
                  </button>
                  {open ? (
                    <p className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                      {faq.a}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </BookChrome>
  );
}