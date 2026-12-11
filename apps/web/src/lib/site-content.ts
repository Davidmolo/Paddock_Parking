/** Phoenix Storage Yards public marketing site — Elwood 925 only (not Paddock). */

import { catalogEntry } from "@/lib/property-catalog";
import { formatStreetCity } from "@/lib/property-display";

/** Only yard shown on phoenixstorageyards.com (Art: no Paddock association on the public site). */
export const PUBLIC_WEBSITE_YARD_ID = "elwood-925";

export function isPublicWebsitePropertyId(id: string) {
  return id === PUBLIC_WEBSITE_YARD_ID;
}

/** Matches Phoenix logo + apps/web globals.css (--ink, --accent). */
export const SITE_THEME = {
  ink: "#0b1846",
  accent: "#f39a2c",
  accentInk: "#0b1846",
  accentOnDark: "#f39a2c",
  warm: "#eef1f5",
} as const;

/** Source files from Art are 330px; @2x assets are upscaled for hero/gallery display. */
export const MARKETING_IMAGE_SIZE = 1280;

export const MARKETING_PHOTOS = {
  hero: "/marketing/elwood-aerial-hero@2x.jpg",
  gallery: [
    "/marketing/elwood-aerial-lot@2x.jpg",
    "/marketing/elwood-aerial-city@2x.jpg",
    "/marketing/elwood-aerial-yard@2x.jpg",
    "/marketing/elwood-aerial-hero@2x.jpg",
  ],
} as const;

export const SITE_PHONE = "(520) 329-7920";
export const SITE_PHONE_TEL = "tel:+15203297920";
export const SITE_EMAIL = "info@phoenixstorageyards.com";

export const SERVICES = [
  {
    slug: "truck-and-trailer-storage",
    title: "Truck & Trailer Storage",
    blurb: "Secure outdoor spots for tractors, trailers, and fleet units near I-10.",
    popular: true,
  },
  {
    slug: "heavy-equipment-storage",
    title: "Heavy Equipment Storage",
    blurb: "Gated gravel yard with room for excavators, loaders, and contractor gear.",
  },
  {
    slug: "outdoor-storage-yard",
    title: "Outdoor Storage Yard",
    blurb: "Month-to-month outdoor storage at 925 E Elwood St — no long contracts.",
  },
  {
    slug: "storage-by-square-foot",
    title: "Storage by Square Foot",
    blurb: "Sized pads for materials and rolling stock when you need flexible space.",
  },
] as const;

export const WHAT_WE_PARK = [
  {
    title: "Semi Trucks & Trailers",
    blurb: "Day cabs, sleeper tractors, and 53-foot trailers — wide lanes for easy in and out.",
  },
  {
    title: "Heavy Equipment",
    blurb: "Excavators, skid steers, and other job-site iron on a secure, gated lot.",
  },
  {
    title: "Contractor Staging",
    blurb: "Trailers, tools, and materials in one place instead of scattered job sites.",
  },
  {
    title: "RV & Camper Parking",
    blurb: "Outdoor parking when you need secure space away from the driveway.",
  },
] as const;

export const PRICING_TIERS = [
  {
    title: "Parking Spot",
    size: "Truck & trailer spaces",
    price: null as string | null,
    items: [
      "Outdoor gated access",
      "Month-to-month terms",
      "Live availability online",
      "Book and sign digitally",
    ],
  },
  {
    title: "Storage & Acreage",
    size: "Pads and parcels",
    price: null as string | null,
    items: [
      "Equipment and material storage",
      "Flexible sizing",
      "Staff confirms your layout",
      "Contact us for custom quotes",
    ],
  },
] as const;

function mapsUrl(address: string, city: string) {
  const q = `${address} ${city}`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

const publicYard = () => catalogEntry(PUBLIC_WEBSITE_YARD_ID);

/** Single marketing location — 925 Elwood. */
export const LOCATIONS = (() => {
  const yard = publicYard();
  if (!yard) return [];
  return [
    {
      id: yard.id,
      name: yard.shortName,
      fullName: yard.fullName,
      address: formatStreetCity(yard.address, yard.city),
      maps: mapsUrl(yard.address, yard.city),
    },
  ];
})();

export const FAQS = [
  {
    q: "Where is Phoenix Storage Yards?",
    a: "925 East Elwood Street, Phoenix, AZ 85040 — a gated outdoor yard for trucks, trailers, and contractor equipment.",
  },
  {
    q: "What can I store there?",
    a: "Commercial vehicles, trailers, heavy equipment, RVs, and contractor staging — outdoor storage built for working fleets.",
  },
  {
    q: "Do you show yard maps online?",
    a: "No. The public site shows live inventory counts only. Our team assigns your spot after you book.",
  },
  {
    q: "Are leases month-to-month?",
    a: "Yes. Book online, sign your agreement digitally, and pay without a long-term lock-in.",
  },
  {
    q: "How do I get started?",
    a: "Choose Book Now, complete your details, and sign. Staff finishes onboarding and gate access in the portal.",
  },
] as const;