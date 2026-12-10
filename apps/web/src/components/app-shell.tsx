"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Menu, X, Building2, ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { text } from "@/constants/text";
import { NAV_GROUPS, NAV_ITEMS, type NavGroup } from "@/lib/nav";
import { useApp } from "@/components/app-provider";
import { BookingBell } from "@/components/booking-bell";
import { PendingRequestsModal } from "@/components/pending-requests-modal";
import { ProfileMenu } from "@/components/profile-menu";
import { ScreenTitleProvider } from "@/components/screen-title";
import { SelectMenu } from "@/components/ui/select-menu";
import { cn } from "@/lib/utils";
import { prefetchAllScreens, prefetchScreenData } from "@/lib/prefetch";
import { GlobalSearch } from "@/components/global-search";

function hrefPath(href: string) {
  return href.split("?")[0];
}

function isNavActive(pathname: string, href: string) {
  const path = hrefPath(href);
  if (path === "/dashboard") return pathname === "/dashboard";
  if (path === "/customers") {
    return (
      pathname === "/customers" ||
      (pathname.startsWith("/customers/") &&
        !pathname.startsWith("/customers/vendors") &&
        !pathname.startsWith("/customers/compliance") &&
        !pathname.startsWith("/customers/archived"))
    );
  }
  if (path === "/customers/archived") {
    return pathname === "/customers/archived";
  }
  if (path === "/settings") {
    return pathname === "/settings" || pathname.startsWith("/settings/");
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, ready, properties, propertyId, setPropertyId } = useApp();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);
  const [screenTitle, setScreenTitle] = useState("");
  const setTitle = useCallback((title: string) => {
    setScreenTitle(title);
  }, []);
  const [, startTransition] = useTransition();
  const warmed = useRef(false);

  const defaultOpen = useMemo(() => {
    const openLabels = new Set<string>();
    for (const g of NAV_GROUPS) {
      if (!g.expandable || !g.label) continue;
      if (g.items.some((i) => isNavActive(pathname, i.href))) {
        openLabels.add(g.label);
      }
    }
    return openLabels;
  }, [pathname]);

  const [expanded, setExpanded] = useState<Set<string>>(defaultOpen);

  useEffect(() => {
    setExpanded((prev) => {
      const next = new Set(prev);
      for (const label of defaultOpen) next.add(label);
      return next;
    });
  }, [defaultOpen]);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("pp_sidebar") === "1");
    setSidebarReady(true);
  }, []);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      window.localStorage.setItem("pp_sidebar", next ? "1" : "0");
      return next;
    });
  }

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
  }, [ready, user, router]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    NAV_ITEMS.forEach((item) => {
      void router.prefetch(hrefPath(item.href));
    });
    void router.prefetch("/profile");
  }, [router]);

  useEffect(() => {
    if (!user || warmed.current) return;
    warmed.current = true;
    void prefetchAllScreens(queryClient, propertyId);
  }, [user, propertyId, queryClient]);

  useEffect(() => {
    if (!user) return;
    void prefetchAllScreens(queryClient, propertyId);
  }, [propertyId, user, queryClient]);

  function warmRoute(href: string) {
    const path = hrefPath(href);
    void router.prefetch(path);
    void prefetchScreenData(queryClient, path, propertyId);
  }

  function toggleGroup(label: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  if (!ready || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--canvas)]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  return (
    <ScreenTitleProvider setTitle={setTitle}>
    <div className="fixed inset-0 flex overflow-hidden overscroll-none bg-[var(--canvas)] text-[var(--ink)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-0 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(10,22,40,0.08),transparent_70%)]" />
        <div className="absolute right-0 top-40 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(10,22,40,0.05),transparent_70%)]" />
      </div>

      <div className="relative flex h-full min-h-0 w-full">
        <aside
          className={cn(
            "hidden h-full shrink-0 flex-col overflow-hidden bg-[var(--ink)] px-2 py-4 text-white lg:flex",
            sidebarReady && "transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            collapsed ? "w-[4.25rem]" : "w-56",
          )}
        >
          <Brand compact={collapsed} />
          <nav className="mt-6 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden overscroll-none pb-3">
            {NAV_GROUPS.map((group, gi) => (
              <NavBlock
                key={group.label ?? `group-${gi}`}
                group={group}
                gi={gi}
                pathname={pathname}
                expanded={expanded}
                collapsed={collapsed}
                onToggle={toggleGroup}
                warmRoute={warmRoute}
                startTransition={startTransition}
              />
            ))}
          </nav>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="mt-2 inline-flex h-9 items-center gap-2 overflow-hidden rounded-lg px-2.5 text-[13px] font-medium text-white/80 hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <PanelLeftClose className="h-4 w-4 shrink-0" />
            )}
            <span
              className={cn(
                "whitespace-nowrap transition-[max-width,opacity] duration-200",
                collapsed ? "max-w-0 opacity-0" : "max-w-[8rem] opacity-100",
              )}
            >
              Collapse
            </span>
          </button>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="z-30 flex shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 sm:gap-3 sm:px-5">
            <button
              className="shrink-0 rounded-xl border border-[var(--border)] p-2 lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <h1
              key={pathname}
              className="min-w-0 max-w-[40%] truncate text-[15px] font-semibold tracking-tight text-[var(--ink)] motion-safe:animate-[screen-title_180ms_ease-out] sm:max-w-none sm:flex-1"
            >
              {screenTitle}
            </h1>
            <GlobalSearch />
            <div className="flex shrink-0 items-center gap-2">
                <BookingBell />
                <div className="relative w-24 min-w-0 sm:w-40 lg:w-52">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                  <SelectMenu
                    ariaLabel="Filter by yard"
                    value={propertyId}
                    onChange={(next) =>
                      setPropertyId(next === "all" ? "all" : next)
                    }
                    size="sm"
                    className="h-10 pl-8"
                    options={[
                      { value: "all", label: "All yards" },
                      ...properties.map((property) => ({
                        value: property.id,
                        label: property.name,
                      })),
                    ]}
                  />
                </div>
                <ProfileMenu />
            </div>
          </header>

          {open ? (
            <div className="fixed inset-0 z-40 lg:hidden">
              <button
                type="button"
                className="absolute inset-0 bg-black/45"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
              />
              <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col bg-[var(--ink)] px-3 py-4 text-white shadow-2xl">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5" prefetch>
                    <img
                      src="/phoenix-logo.png"
                      alt=""
                      className="h-9! w-9! rounded bg-white object-cover object-top"
                    />
                    <span className="truncate text-sm font-semibold text-[var(--accent)]">{text.brand.logoAlt}</span>
                  </Link>
                  <button
                    type="button"
                    className="shrink-0 rounded-lg p-2 hover:bg-white/10"
                    aria-label="Close menu"
                    onClick={() => setOpen(false)}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="min-h-0 flex-1 overflow-y-auto overscroll-none">
                  {NAV_GROUPS.map((group, gi) => (
                    <NavBlock
                      key={group.label ?? `m-group-${gi}`}
                      group={group}
                      gi={gi}
                      pathname={pathname}
                      expanded={expanded}
                      onToggle={toggleGroup}
                      warmRoute={warmRoute}
                      startTransition={startTransition}
                      mobile
                    />
                  ))}
                </nav>
              </aside>
            </div>
          ) : null}

          <main className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden px-4 py-4 sm:px-5">
            {children}
          </main>
        </div>
      </div>
    </div>
      <PendingRequestsModal />
    </ScreenTitleProvider>
  );
}

const navBtnClass =
  "flex h-9 w-full items-center gap-2.5 overflow-hidden whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium";

function NavBlock({
  group,
  pathname,
  expanded,
  collapsed = false,
  onToggle,
  warmRoute,
  startTransition,
}: {
  group: NavGroup;
  gi: number;
  pathname: string;
  expanded: Set<string>;
  collapsed?: boolean;
  onToggle: (label: string) => void;
  warmRoute: (href: string) => void;
  startTransition: (cb: () => void) => void;
  mobile?: boolean;
}) {
  const expandable = Boolean(group.expandable && group.label);
  const isOpen = collapsed || !expandable || expanded.has(group.label!);
  const GroupIcon = group.icon;

  return (
    <section className="flex min-w-0 flex-col gap-0.5">
      {expandable ? (
        <button
          type="button"
          onClick={() => onToggle(group.label!)}
          aria-expanded={isOpen}
          className={cn(
            navBtnClass,
            "text-left text-white/55 hover:bg-white/10 hover:text-white",
            collapsed && "pointer-events-none h-0 py-0 opacity-0",
          )}
        >
          {GroupIcon ? <GroupIcon className="h-4 w-4 shrink-0" /> : null}
          <span className="min-w-0 flex-1 truncate">{group.label}</span>
          <ChevronDown
            className={cn(
              "relative -top-px h-4 w-4 shrink-0 text-white/45 transition-transform duration-200",
              isOpen ? "rotate-0" : "-rotate-90",
            )}
          />
        </button>
      ) : null}

      <div
        className={cn(
          "grid",
          !collapsed && "transition-[grid-template-rows] duration-200 ease-out",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div
            className={cn(
              "flex flex-col gap-0.5",
              expandable && !collapsed && "ml-3 border-l border-white/15 pl-2",
            )}
          >
            {group.items.map((item) => {
              const active = isNavActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  prefetch
                  title={item.label}
                  onMouseEnter={() => warmRoute(item.href)}
                  onFocus={() => warmRoute(item.href)}
                  onClick={() => {
                    startTransition(() => undefined);
                  }}
                  className={cn(
                    navBtnClass,
                    "hover:bg-white/10 hover:text-white",
                    active
                      ? "bg-white/10 font-semibold text-white shadow-[inset_2px_0_0_var(--accent)]"
                      : "text-white/70",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-current" />
                  <span
                    className={cn(
                      "truncate transition-opacity duration-150",
                      collapsed ? "w-0 opacity-0" : "opacity-100",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 overflow-hidden" prefetch title={text.brand.logoAlt}>
      <img
        src="/phoenix-logo.png"
        alt=""
        className={cn(
          "shrink-0 rounded-md bg-white object-cover object-top",
          compact ? "h-8! w-8!" : "h-9! w-9!",
        )}
      />
      <span className={cn("min-w-0 text-[13px] font-semibold leading-tight text-[var(--accent)]", compact && "sr-only")}>
        {text.brand.logoAlt}
      </span>
    </Link>
  );
}
