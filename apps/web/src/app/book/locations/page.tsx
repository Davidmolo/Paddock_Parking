import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import {
  BookChrome,
  BOOK_BODY,
  BOOK_HERO,
  BOOK_PANEL,
  BOOK_SHELL,
} from "@/components/book/book-chrome";
import { LOCATIONS, SITE_PHONE, SITE_PHONE_TEL } from "@/lib/site-content";

export default function LocationsPage() {
  return (
    <BookChrome>
      <section className={BOOK_HERO}>
        <div className={BOOK_SHELL}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--site-accent-soft)]">
            Location
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-sora)] text-4xl font-semibold tracking-tight sm:text-5xl">
            925 East Elwood Street
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75">
            Phoenix Storage Yards operates this gated outdoor yard in Phoenix.
            Browse live inventory counts online — no yard layouts on the public
            site.
          </p>
          <Link
            href="/book/spots"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[var(--site-accent)] px-6 py-3.5 text-sm font-bold text-[var(--site-accent-ink)]"
          >
            See availability <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className={BOOK_BODY}>
        <div className={BOOK_SHELL}>
          <div className="mx-auto max-w-xl">
            {LOCATIONS.map((loc) => (
              <article key={loc.id} className={BOOK_PANEL}>
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--accent)]/15 text-[var(--site-accent)]">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-lg font-semibold text-[var(--site-ink)]">
                      {loc.name}
                    </h2>
                    <p className="text-sm font-medium text-slate-600">
                      {loc.fullName}
                    </p>
                    <p className="pt-1 text-sm leading-relaxed text-[var(--muted)]">
                      {loc.address}
                    </p>
                    <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-[var(--site-accent)]">
                      Gated 24/7
                    </p>
                    <div className="flex flex-wrap gap-x-5 gap-y-2 pt-4 text-sm font-semibold">
                      <a href={SITE_PHONE_TEL} className="text-[var(--site-ink)]">
                        {SITE_PHONE}
                      </a>
                      <a
                        href={loc.maps}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--muted)] underline-offset-2 hover:underline"
                      >
                        Get Directions
                      </a>
                      <Link href={`/book/${loc.id}`} className="text-[var(--site-ink)]">
                        Book →
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </BookChrome>
  );
}