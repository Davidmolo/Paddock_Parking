/**
 * One row per real land (yard). Staff UI and public site show:
 *   1. shortName (bold)
 *   2. fullName (subtitle when different)
 *   3. address + city (when showAddress)
 *
 * To bring a yard live: set live true, fill address/city/QB, add propertyMetrics + lots in seed,
 * add sitePlanSlug + yard-maps HTML + drawable yard bootstrap when there is an inventory map.
 */

export type SitePlanSlug = 'elwood' | '325' | '6060';

export type PropertyCatalogEntry = {
  id: string;
  sortOrder: number;
  shortName: string;
  fullName: string;
  address: string;
  city: string;
  legalEntityName: string;
  quickBooksCompany: string;
  live: boolean;
  sitePlanSlug?: SitePlanSlug;
  bookTags?: string[];
};

export const PROPERTY_CATALOG: PropertyCatalogEntry[] = [
  {
    id: 'prop-16',
    sortOrder: 10,
    shortName: 'Paddock 16',
    fullName: 'Paddock Storage Yards 16 LLC',
    address: '2005 E Elwood St',
    city: 'Phoenix, AZ 85040',
    legalEntityName: 'Paddock Storage Yards 16 LLC',
    quickBooksCompany: 'Paddock Storage Yards 16 LLC',
    live: true,
    sitePlanSlug: 'elwood',
    bookTags: ['Near I-10 & I-17', 'Fenced & Secured', 'Flexible Spaces'],
  },
  {
    id: 'elwood-925',
    sortOrder: 20,
    shortName: 'Elwood 925',
    fullName: 'Phoenix Storage Yards',
    address: '925 East Elwood Street',
    city: 'Phoenix, AZ 85040',
    legalEntityName: 'Phoenix Storage Yards',
    quickBooksCompany: 'Phoenix Storage Yards',
    live: true,
    bookTags: ['Phoenix Storage Yards', 'Gated 24/7', 'Truck & trailer spots'],
  },
  {
    id: 'prop-325',
    sortOrder: 30,
    shortName: 'Paddock 325',
    fullName: 'Paddock Parking 325',
    address: '325 S 31st Ave',
    city: 'Phoenix, AZ 85009',
    legalEntityName: 'Paddock Parking 325 LLC',
    quickBooksCompany: 'Paddock Parking 325',
    live: true,
    sitePlanSlug: '325',
    bookTags: ['Central Location', 'Gated Access', 'Lighting'],
  },
  {
    id: 'prop-6060',
    sortOrder: 40,
    shortName: 'Paddock 6060',
    fullName: 'Paddock Parking',
    address: '6060 W Washington St',
    city: 'Phoenix, AZ 85043',
    legalEntityName: 'Paddock Parking 6060 LLC',
    quickBooksCompany: 'Paddock Parking',
    live: true,
    sitePlanSlug: '6060',
    bookTags: ['8 min to I-10', 'Heavy Industrial Zoning', 'Video Surveillance'],
  },
  // —— Planned (same shape; flip live when David adds the yard) ——
  {
    id: 'prop-51',
    sortOrder: 50,
    shortName: 'Paddock 51',
    fullName: 'Paddock Parking 51',
    address: '',
    city: '',
    legalEntityName: '',
    quickBooksCompany: '',
    live: false,
  },
  {
    id: 'anthem-rio',
    sortOrder: 60,
    shortName: 'Anthem / Rio Vista',
    fullName: 'Anthem / Rio Vista',
    address: '',
    city: '',
    legalEntityName: '',
    quickBooksCompany: '',
    live: false,
  },
];

const sorted = [...PROPERTY_CATALOG].sort((a, b) => a.sortOrder - b.sortOrder);

export function liveCatalogEntries() {
  return sorted.filter((e) => e.live);
}

export function livePropertyIds() {
  return liveCatalogEntries().map((e) => e.id);
}

export function catalogEntry(id: string) {
  return PROPERTY_CATALOG.find((e) => e.id === id);
}

export function catalogNameMaps() {
  const short: Record<string, string> = {};
  const full: Record<string, string> = {};
  for (const e of PROPERTY_CATALOG) {
    short[e.id] = e.shortName;
    full[e.id] = e.fullName;
  }
  return { short, full };
}

export function catalogQuickBooksCompanies() {
  return liveCatalogEntries()
    .filter((e) => e.quickBooksCompany.trim())
    .map((e) => ({
      propertyId: e.id,
      company: e.quickBooksCompany,
    }));
}

export function catalogToPropertyRow(e: PropertyCatalogEntry) {
  return {
    id: e.id,
    name: e.shortName,
    fullName: e.fullName,
    address: e.address,
    city: e.city,
    legalEntityName: e.legalEntityName,
  };
}

export type QuickBooksLandRow = {
  propertyId: string;
  shortName: string;
  company: string;
};

type LandQuickBooksLabels = {
  name: string;
  fullName?: string;
  legalEntityName?: string;
};

/** Intuit company name for one land — catalog first, else COI / lease entity on custom yards. */
export function quickBooksCompanyForLand(
  propertyId: string,
  land: LandQuickBooksLabels,
): string {
  const fromCatalog = catalogEntry(propertyId)?.quickBooksCompany.trim();
  if (fromCatalog) return fromCatalog;
  return (
    land.legalEntityName?.trim() ||
    land.fullName?.trim() ||
    ''
  );
}

/** One connect row per live land in PMS (seed + stored yards). */
export function quickBooksYardsFromLands(
  lands: Array<{ id: string } & LandQuickBooksLabels>,
): QuickBooksLandRow[] {
  return lands.map((land) => ({
    propertyId: land.id,
    shortName: land.name,
    company: quickBooksCompanyForLand(land.id, land),
  }));
}