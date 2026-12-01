/**
 * Inventory site-plan maps (apps/web/public/yard-maps) — admin ops only.
 * Four live yards; site-plan maps for Paddock 16, 325, and 6060 only.
 */

import { liveCatalogEntries, type SitePlanSlug } from "@/lib/property-catalog";
import { LIVE_PROPERTY_ORDER, type LivePropertyId } from "@/lib/yards";

export type { SitePlanSlug };

export type SitePlanOption = {
  propertyId: LivePropertyId;
  slug: SitePlanSlug;
  label: string;
};

export const SITE_PLAN_OPTIONS: SitePlanOption[] = liveCatalogEntries()
  .filter((yard): yard is typeof yard & { sitePlanSlug: SitePlanSlug } =>
    Boolean(yard.sitePlanSlug),
  )
  .map((yard) => ({
    propertyId: yard.id as LivePropertyId,
    slug: yard.sitePlanSlug,
    label: yard.shortName,
  }));

export const PROPERTY_SITE_PLAN: Record<LivePropertyId, SitePlanSlug> =
  Object.fromEntries(
    SITE_PLAN_OPTIONS.map((o) => [o.propertyId, o.slug]),
  ) as Record<LivePropertyId, SitePlanSlug>;

export function sitePlanUrl(slug: SitePlanSlug): string {
  return `/yard-maps/${slug}.html?ops=1&v=12`;
}

export function sitePlanForProperty(
  propertyId: string | "all",
): SitePlanSlug | null {
  if (propertyId === "all") return null;
  return PROPERTY_SITE_PLAN[propertyId as LivePropertyId] ?? null;
}

/** Resolve which yard map to show — prefers header filter, else first plan. */
export function resolveSitePlan(
  propertyId: string | "all",
  preferredPropertyId?: string | null,
): SitePlanOption {
  if (propertyId !== "all") {
    const hit = SITE_PLAN_OPTIONS.find((o) => o.propertyId === propertyId);
    if (hit) return hit;
  }
  if (preferredPropertyId) {
    const hit = SITE_PLAN_OPTIONS.find(
      (o) => o.propertyId === preferredPropertyId,
    );
    if (hit) return hit;
  }
  const first =
    SITE_PLAN_OPTIONS.find((o) => o.propertyId === LIVE_PROPERTY_ORDER[0]) ??
    SITE_PLAN_OPTIONS[0];
  return first;
}
