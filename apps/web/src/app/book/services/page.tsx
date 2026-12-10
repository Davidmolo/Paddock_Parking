import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  BookChrome,
  BOOK_BODY,
  BOOK_HERO,
  BOOK_SHELL,
} from "@/components/book/book-chrome";
import { SERVICES, WHAT_WE_PARK } from "@/lib/site-content";

export default function ServicesPage() {
  return (
    <BookChrome>
      <section className={BOOK_HERO}>
        <div className={BOOK_SHELL}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--site-accent-soft)]">
            Services
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-sora)] text-4xl font-semibold tracking-tight sm:text-5xl">
            Storage at 925 Elwood
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75">
            Outdoor storage for trucks, trailers, and contractor equipment —
            gated access and month-to-month terms.
          </p>
          <Link
            href="/book/spots"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[var(--site-accent)] px-6 py-3.5 text-sm font-bold text-[var(--site-accent-ink)]"
          >
            Book Now <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className={BOOK_BODY}>
        <div className={`${BOOK_SHELL} mx-auto max-w-3xl space-y-6`}>
          {SERVICES.map((s) => (
            <article
              key={s.slug}
              id={s.slug}
              className="scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-[var(--shadow-card)] sm:p-10"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-[var(--site-ink)]">
                  {s.title}
                </h2>
                {"popular" in s && s.popular ? (
                  <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--site-ink)]">
                    Most Popular
                  </span>
                ) : null}
              </div>
              <p className="mt-4 max-w-2xl leading-relaxed text-[var(--muted)]">
                {s.blurb}
              </p>
              <Link
                href="/book/spots"
                className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-[var(--site-ink)]"
              >
                Check availability <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-[var(--border)] bg-[var(--surface)] py-14 sm:py-16">
        <div className={BOOK_SHELL}>
          <h2 className="text-2xl font-semibold text-[var(--site-ink)]">
            What we park
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {WHAT_WE_PARK.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 sm:p-7"
              >
                <h3 className="font-semibold text-[var(--site-ink)]">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                  {item.blurb}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </BookChrome>
  );
}