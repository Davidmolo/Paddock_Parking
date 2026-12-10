import Link from "next/link";
import {
  BookChrome,
  BOOK_BODY,
  BOOK_HERO,
  BOOK_PANEL,
  BOOK_SHELL,
} from "@/components/book/book-chrome";

const POSTS = [
  {
    title: "Why contractors choose gated outdoor yards over mini-storage",
    blurb:
      "Wide lanes, 24/7 access, and room for excavators — what a real contractor yard needs.",
  },
  {
    title: "Lease by the acre vs by the spot in Phoenix",
    blurb:
      "When a single stall is enough, and when staging gear needs a half-acre or more.",
  },
  {
    title: "Live cameras and zero theft: how we think about security",
    blurb:
      "Gate codes alone aren't enough. See how live visibility changes the game.",
  },
] as const;

export default function BlogPage() {
  return (
    <BookChrome>
      <section className={BOOK_HERO}>
        <div className={BOOK_SHELL}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--site-accent-soft)]">
            Blog
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-sora)] text-4xl font-semibold tracking-tight sm:text-5xl">
            Insights for Phoenix fleets & contractors
          </h1>
        </div>
      </section>
      <section className={BOOK_BODY}>
        <div className={BOOK_SHELL}>
          <div className="grid gap-6 md:grid-cols-3 md:gap-8 lg:gap-10">
            {POSTS.map((post) => (
              <article key={post.title} className={`${BOOK_PANEL} flex flex-col`}>
                <h2 className="font-semibold leading-snug text-[var(--site-ink)]">
                  {post.title}
                </h2>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-[var(--muted)]">
                  {post.blurb}
                </p>
                <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Coming soon
                </p>
              </article>
            ))}
          </div>
          <div className="mt-10 sm:mt-12">
            <Link
              href="/book/spots"
              className="inline-flex rounded-lg bg-[var(--site-accent)] px-6 py-3.5 text-sm font-bold text-[var(--site-accent-ink)]"
            >
              Book a yard
            </Link>
          </div>
        </div>
      </section>
    </BookChrome>
  );
}