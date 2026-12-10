import Link from "next/link";
import {
  BookChrome,
  BOOK_BODY,
  BOOK_HERO,
  BOOK_PROSE_CARD,
  BOOK_SHELL,
} from "@/components/book/book-chrome";
import { SITE_EMAIL } from "@/lib/site-content";

export default function PartnerPage() {
  return (
    <BookChrome>
      <section className={BOOK_HERO}>
        <div className={BOOK_SHELL}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--site-accent-soft)]">
            Partner With Us
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-sora)] text-4xl font-semibold tracking-tight sm:text-5xl">
            Landowners & operators
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75">
            Have land or a yard that could work as secure outdoor storage?
            Partner with Phoenix Storage Yards to put it to work.
          </p>
        </div>
      </section>
      <section className={BOOK_BODY}>
        <div className={BOOK_SHELL}>
          <div className={BOOK_PROSE_CARD}>
            <p>
              Email us with your property details and we&apos;ll follow up.
            </p>
            <div className="book-prose-actions">
              <a
                href={`mailto:${SITE_EMAIL}?subject=Partner%20With%20Us`}
                className="book-cta-button"
              >
                Email us
              </a>
              <a href={`mailto:${SITE_EMAIL}`} className="book-cta-email">
                {SITE_EMAIL}
              </a>
            </div>
            <p className="book-prose-note">
              Looking to store equipment instead?{" "}
              <Link
                href="/book/spots"
                className="font-semibold text-[var(--site-ink)] underline-offset-2 hover:underline"
              >
                Book a spot
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </BookChrome>
  );
}