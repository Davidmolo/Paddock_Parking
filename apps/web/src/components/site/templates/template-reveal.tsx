"use client";

import { motion, useInView } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
};

export function TemplateReveal({ children, className, delay = 0, y = 32 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px 0px" });
  return (
    <motion.div
      ref={ref}
      className={cn(className)}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function TemplateSectionHead({
  kicker,
  title,
  body,
  align = "left",
  dark = false,
}: {
  kicker?: string;
  title: string;
  body?: string;
  align?: "left" | "center";
  dark?: boolean;
}) {
  return (
    <div className={cn(align === "center" && "mx-auto max-w-3xl text-center")}>
      {kicker ? <p className="mkt-section-kicker">{kicker}</p> : null}
      <h2
        className={cn(
          "mt-3 font-[family-name:var(--font-sora)] text-3xl font-semibold tracking-tight sm:text-4xl",
          dark ? "text-white" : "text-[var(--site-ink)]",
        )}
      >
        {title}
      </h2>
      {body ? (
        <p
          className={cn(
            "mt-4 text-base leading-relaxed sm:text-lg",
            dark ? "text-white/75" : "text-slate-600",
            align === "center" && "mx-auto max-w-2xl",
          )}
        >
          {body}
        </p>
      ) : null}
      <div
        className={cn(
          "mt-5 h-1 w-14 rounded-full bg-[var(--site-accent)]",
          align === "center" && "mx-auto",
        )}
      />
    </div>
  );
}