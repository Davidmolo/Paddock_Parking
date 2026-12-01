import { catalogNameMaps, catalogQuickBooksCompanies } from './property-catalog.js';

const { short: PROPERTY_SHORT, full: PROPERTY_FULL } = catalogNameMaps();

export const PROPERTY_SHORT_NAME: Record<string, string> = PROPERTY_SHORT;

export const PROPERTY_FULL_NAME: Record<string, string> = PROPERTY_FULL;

export const PHOENIX_925_SHORT = 'Elwood 925';
export const PHOENIX_925_FULL = 'Phoenix Storage Yards';

export function isElwood925(text: string) {
  return /925/i.test(text) && /elwood/i.test(text);
}

export function shortNameFromAddress(address: string): string {
  const line = address.replace(/\s+/g, ' ').trim();
  if (isElwood925(line)) return PHOENIX_925_SHORT;
  const num =
    line.match(/^\s*(\d{2,6})\b/)?.[1] ?? line.match(/\b(\d{2,6})\b/)?.[1];
  const street = line.match(
    /\d+\s+(?:(?:N|S|E|W|North|South|East|West)\.?\s+)?(.+?)\s+(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Ln|Lane|Way|Ct|Court|Pl|Place)\b/i,
  );
  const word = street?.[1]?.trim().split(/\s+/).filter(Boolean).pop() ?? '';
  if (word && num) {
    const cap = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    return `${cap} ${num}`;
  }
  return line.split(',')[0]?.trim() || line;
}

export function fullNameFromAddress(address: string, short?: string): string {
  if (isElwood925(`${address} ${short ?? ''}`)) return PHOENIX_925_FULL;
  return '';
}

export function propertyShortName(id: string, fallback = '') {
  return PROPERTY_SHORT_NAME[id] ?? fallback;
}

export function propertyFullName(id: string, fallback = '') {
  return PROPERTY_FULL_NAME[id] ?? fallback;
}

export function yardShortName(
  propertyId: string | undefined,
  rawName: string,
  address?: string,
) {
  if (propertyId && PROPERTY_SHORT_NAME[propertyId]) {
    return PROPERTY_SHORT_NAME[propertyId];
  }
  const trimmed = rawName.trim();
  if (trimmed) return trimmed;
  if (address?.trim()) return shortNameFromAddress(address);
  if (isElwood925(rawName)) return PHOENIX_925_SHORT;
  return '';
}

export function yardFullName(
  propertyId: string | undefined,
  shortName: string,
  address?: string,
  storedFull?: string,
) {
  if (storedFull?.trim()) return storedFull.trim();
  if (propertyId && PROPERTY_FULL_NAME[propertyId]) {
    return PROPERTY_FULL_NAME[propertyId];
  }
  const guess = fullNameFromAddress(address ?? shortName, shortName);
  if (guess) return guess;
  return '';
}

export function formatStreetCity(address?: string, city?: string) {
  return [address?.trim(), city?.trim()].filter(Boolean).join(', ');
}

export function normalizeYardNames<
  T extends {
    id: string;
    name: string;
    address?: string;
    city?: string;
    fullName?: string;
  },
>(yard: T): T {
  const line = [yard.address, yard.city].filter(Boolean).join(', ').trim();
  const short = yardShortName(yard.id, yard.name, line || yard.address);
  const full =
    yard.fullName?.trim() ||
    yardFullName(yard.id, short, line || yard.address) ||
    undefined;
  return { ...yard, name: short, fullName: full };
}

export function quickBooksIntuitAppName() {
  return (
    process.env.QUICKBOOKS_INTUIT_APP_NAME?.trim() ||
    'Paddock Parking Management'
  );
}

export const QUICKBOOKS_COMPANIES = catalogQuickBooksCompanies();