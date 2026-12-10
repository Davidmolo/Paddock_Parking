import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  BookChrome,
  BOOK_BODY,
  BOOK_HERO,
  BOOK_PROSE_CARD,
  BOOK_SHELL,
} from "@/components/book/book-chrome";

export default function AboutPage() {
  return (
    <BookChrome>
      <section className={BOOK_HERO}>
        <div className={BOOK_SHELL}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--site-accent-soft)]">
            About Us
          </p>
          <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-sora)] text-4xl font-semibold tracking-tight sm:text-5xl">
            Outdoor storage for Phoenix contractors and fleets
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75">
            Phoenix Storage Yards runs a gated yard at 925 E Elwood — built for
            trucks, trailers, and job-site equipment with month-to-month terms.
          </p>
        </div>
      </section>
      <section className={BOOK_BODY}>
        <div className={BOOK_SHELL}>
          <div className={BOOK_PROSE_CARD}>
            <p>
              This is commercial outdoor storage: wide drive lanes, perimeter
              security, and automated gate access for the vehicles and gear you
              use every day.
            </p>
            <p>
              Book online, sign digitally, and manage invoices in the customer
              portal. Our team completes onboarding and assigns your space after
              you submit your lease.
            </p>
            <div className="book-prose-actions">
              <Link href="/book/spots" className="book-cta-button">
                Book Now
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </BookChrome>
  );
}