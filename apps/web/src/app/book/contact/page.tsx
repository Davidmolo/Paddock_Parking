import Link from "next/link";
import {
  BookChrome,
  BOOK_BODY,
  BOOK_HERO,
  BOOK_PANEL,
  BOOK_SHELL,
} from "@/components/book/book-chrome";
import {
  LOCATIONS,
  SITE_EMAIL,
  SITE_PHONE,
  SITE_PHONE_TEL,
} from "@/lib/site-content";

export default function ContactPage() {
  return (
    <BookChrome>
      <section className={BOOK_HERO}>
        <div className={BOOK_SHELL}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--site-accent-soft)]">
            Contact
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-sora)] text-4xl font-semibold tracking-tight sm:text-5xl">
            Talk to Phoenix Storage Yards
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75">
            Call, email, or book online — we&apos;ll help you get on the yard.
          </p>
        </div>
      </section>
      <section className={BOOK_BODY}>
        <div className={BOOK_SHELL}>
          <div className="mx-auto grid max-w-4xl gap-8 lg:grid-cols-2 lg:gap-10">
            <div className={`${BOOK_PANEL} space-y-6`}>
              <p>
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Phone
                </span>
                <a
                  href={SITE_PHONE_TEL}
                  className="text-xl font-semibold text-[var(--site-ink)]"
                >
                  {SITE_PHONE}
                </a>
              </p>
              <p>
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Email
                </span>
                <a
                  href={`mailto:${SITE_EMAIL}`}
                  className="text-xl font-semibold text-[var(--site-ink)] break-all"
                >
                  {SITE_EMAIL}
                </a>
              </p>
              <p className="pt-2">
                <Link
                  href="/book/spots"
                  className="inline-flex rounded-lg bg-[var(--site-accent)] px-6 py-3.5 text-sm font-bold text-[var(--site-accent-ink)]"
                >
                  Book Now
                </Link>
              </p>
            </div>
            <div className={BOOK_PANEL}>
              <h2 className="text-lg font-semibold text-[var(--site-ink)]">
                Yard
              </h2>
              <ul className="mt-5 space-y-4 text-sm leading-relaxed text-[var(--muted)]">
                {LOCATIONS.map((loc) => (
                  <li key={loc.id}>
                    <span className="font-semibold text-[var(--site-ink)]">
                      {loc.name}
                    </span>
                    <br />
                    {loc.address}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </BookChrome>
  );
}