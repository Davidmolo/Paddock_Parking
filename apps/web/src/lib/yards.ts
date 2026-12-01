import { livePropertyIds } from "@/lib/property-catalog";

/**
 * Live yards come from property-catalog (live: true).
 * Site-plan maps only where catalog has sitePlanSlug.
 */

export const LIVE_PROPERTY_ORDER = livePropertyIds();

export const LIVE_PROPERTY_IDS = LIVE_PROPERTY_ORDER;

export type LivePropertyId = string;

export function isLivePropertyId(id: string) {
  return LIVE_PROPERTY_ORDER.includes(id);
}

export function isBookablePropertyId(id: string) {
  return LIVE_PROPERTY_ORDER.includes(id) || id.startsWith("yard-");
}
