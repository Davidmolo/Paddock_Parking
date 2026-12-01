import {
  LayoutDashboard,
  Building2,
  Grid3X3,
  Users,
  Wallet,
  FileText,
  Receipt,
  UserPlus,
  ScrollText,
  ShieldCheck,
  Wrench,
  Settings,
  Archive,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  /** Section label in sidebar; omit for ungrouped top items */
  label?: string;
  /** Icon for expandable group button (same look as nav items) */
  icon?: LucideIcon;
  /** Expandable parent (Properties / Customers) */
  expandable?: boolean;
  items: NavItem[];
};

/**
 * FMS-like ops nav (David meeting):
 * Overview · Onboarding · Customers · Properties · Invoices (Invoices + Collections)
 * David: “side menu should have invoice and then underneath collections”
 * Financials → Invoice (all invoices) + Aging (past-due QB-style).
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }],
  },
  {
    items: [{ href: "/bookings", label: "Onboarding", icon: UserPlus }],
  },
  {
    label: "Customers",
    icon: Users,
    expandable: true,
    items: [
      { href: "/customers", label: "All customers", icon: Users },
      { href: "/customers/vendors", label: "Vendors", icon: Wrench },
      { href: "/customers/compliance", label: "Compliance", icon: ShieldCheck },
      { href: "/leases", label: "Leases", icon: ScrollText },
    ],
  },
  {
    label: "Properties",
    icon: Building2,
    expandable: true,
    items: [
      { href: "/lots", label: "Inventory", icon: Grid3X3 },
      { href: "/properties", label: "All properties", icon: Building2 },
    ],
  },
  {
    label: "Financials",
    icon: FileText,
    expandable: true,
    items: [
      { href: "/invoices", label: "Invoice", icon: Receipt },
      { href: "/collections", label: "Aging", icon: Wallet },
    ],
  },
  {
    label: "Settings",
    icon: Settings,
    expandable: true,
    items: [{ href: "/settings/archived", label: "Archived", icon: Archive }],
  },
];

/** Flat list for prefetch / warm routes */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
