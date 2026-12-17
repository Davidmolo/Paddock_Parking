import { Injectable } from '@nestjs/common';
import { DataStoreService } from '../data/data-store.service.js';
import {
  propertyFullName,
  propertyShortName,
} from '../data/property-display.js';

export type GlobalSearchHit = {
  kind:
    | 'customer'
    | 'invoice'
    | 'booking'
    | 'collection'
    | 'property'
    | 'lot';
  id: string;
  label: string;
  detail: string;
  path: string;
  /** Yard context — UI sets the header filter before navigation */
  propertyId?: string;
};

const PRACTICE = new Set(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']);
const MAX = 8;

@Injectable()
export class GlobalSearchService {
  constructor(private readonly store: DataStoreService) {}

  search(raw?: string, propertyId?: string): GlobalSearchHit[] {
    const needle = raw?.trim().toLowerCase();
    if (!needle || needle.length < 2) return [];

    const filterId =
      propertyId && propertyId !== 'all' ? propertyId : undefined;
    const digitNeedle = needle.replace(/\D/g, '');
    const properties: GlobalSearchHit[] = [];
    const lots: GlobalSearchHit[] = [];
    const customers: GlobalSearchHit[] = [];
    const invoices: GlobalSearchHit[] = [];
    const bookings: GlobalSearchHit[] = [];
    const collections: GlobalSearchHit[] = [];

    for (const p of this.store.properties) {
      if (filterId && p.id !== filterId) continue;
      if (!propertyMatches(p, needle)) continue;
      properties.push({
        kind: 'property',
        id: p.id,
        label: propertyShortName(p.id, p.name),
        detail: [p.fullName, p.address].filter(Boolean).join(' · ') || p.address,
        path: `/lots?yard=${encodeURIComponent(p.id)}`,
        propertyId: p.id,
      });
      if (properties.length >= MAX) break;
    }

    for (const lot of this.store.lots) {
      if (filterId && lot.propertyId !== filterId) continue;
      if (!lotMatches(this.store, lot, needle, digitNeedle)) continue;
      const yard = yardLabel(this.store, lot.propertyId);
      const tenant = lot.customerId
        ? this.store.customers.find((c) => c.id === lot.customerId)
        : undefined;
      lots.push({
        kind: 'lot',
        id: lot.id,
        label: `Lot #${lot.number}`,
        detail: [yard, tenant?.name, lot.status].filter(Boolean).join(' · '),
        path: `/lots?yard=${encodeURIComponent(lot.propertyId)}&lot=${encodeURIComponent(lot.id)}`,
        propertyId: lot.propertyId,
      });
      if (lots.length >= MAX) break;
    }

    for (const c of this.store.customers) {
      if (PRACTICE.has(c.id)) continue;
      if (filterId && c.propertyId !== filterId) continue;
      if (!customerMatches(this.store, c, needle, digitNeedle)) continue;
      customers.push({
        kind: 'customer',
        id: c.id,
        label: c.name,
        detail: customerDetail(this.store, c),
        path: `/customers/${c.id}`,
        propertyId: c.propertyId,
      });
      if (customers.length >= MAX) break;
    }

    for (const inv of this.store.invoices) {
      if (filterId && inv.propertyId !== filterId) continue;
      const customer = this.store.customers.find((c) => c.id === inv.customerId);
      const name = customer?.name ?? '';
      const blob = `${inv.number} ${inv.status} ${name} ${customer?.email ?? ''}`.toLowerCase();
      if (!blob.includes(needle) && !phoneMatch(customer?.phone, digitNeedle)) continue;
      const yard = customer ? yardLabel(this.store, customer.propertyId) : '';
      invoices.push({
        kind: 'invoice',
        id: inv.id,
        label: `Invoice ${inv.number}`,
        detail: [name || 'Unknown customer', yard].filter(Boolean).join(' · '),
        path: '/invoices',
        propertyId: inv.propertyId,
      });
      if (invoices.length >= MAX) break;
    }

    for (const b of this.store.bookings) {
      if (filterId && b.propertyId !== filterId) continue;
      const blob =
        `${b.customerName} ${b.email} ${b.phone} ${b.status}`.toLowerCase();
      if (!blob.includes(needle) && !phoneMatch(b.phone, digitNeedle)) continue;
      bookings.push({
        kind: 'booking',
        id: b.id,
        label: b.customerName,
        detail: [
          yardLabel(this.store, b.propertyId),
          b.email,
          b.phone,
          b.status,
        ]
          .filter(Boolean)
          .join(' · '),
        path: '/bookings',
        propertyId: b.propertyId,
      });
      if (bookings.length >= MAX) break;
    }

    for (const row of this.store.collections) {
      const customer = this.store.customers.find((c) => c.id === row.customerId);
      if (!customer || PRACTICE.has(customer.id)) continue;
      if (filterId && customer.propertyId !== filterId) continue;
      if (!customerMatches(this.store, customer, needle, digitNeedle)) continue;
      collections.push({
        kind: 'collection',
        id: row.id,
        label: customer.name,
        detail: [
          yardLabel(this.store, customer.propertyId),
          `Aging · ${row.stage}`,
        ].join(' · '),
        path: '/collections',
        propertyId: customer.propertyId,
      });
      if (collections.length >= MAX) break;
    }

    return [
      ...properties,
      ...lots,
      ...customers,
      ...bookings,
      ...invoices,
      ...collections,
    ].slice(0, 36);
  }
}

function yardLabel(store: DataStoreService, propertyId: string) {
  const p = store.properties.find((row) => row.id === propertyId);
  return propertyShortName(propertyId, p?.name ?? propertyId);
}

function propertyMatches(
  p: { id: string; name: string; fullName: string; address: string; city: string },
  needle: string,
) {
  const blob =
    `${p.name} ${p.fullName} ${p.address} ${p.city} ${propertyShortName(p.id)} ${propertyFullName(p.id)}`.toLowerCase();
  return blob.includes(needle);
}

function lotMatches(
  store: DataStoreService,
  lot: { id: string; propertyId: string; number: string; customerId?: string },
  needle: string,
  digitNeedle: string,
) {
  const tenant = lot.customerId
    ? store.customers.find((c) => c.id === lot.customerId)
    : undefined;
  const blob =
    `${lot.number} ${tenant?.name ?? ''} ${tenant?.contactName ?? ''} ${yardLabel(store, lot.propertyId)} ${propertyFullName(lot.propertyId)}`.toLowerCase();
  if (blob.includes(needle)) return true;
  return phoneMatch(tenant?.phone, digitNeedle);
}

function customerDetail(
  store: DataStoreService,
  c: {
    propertyId: string;
    lotIds: string[];
    contactName: string;
    email: string;
    phone: string;
  },
) {
  const lots = c.lotIds
    .map((id) => store.lots.find((lot) => lot.id === id)?.number)
    .filter(Boolean);
  return [
    yardLabel(store, c.propertyId),
    lots.length ? `Lots ${lots.join(', ')}` : null,
    c.contactName,
    c.email,
    c.phone,
  ]
    .filter(Boolean)
    .join(' · ');
}

function phoneMatch(phone: string | undefined, digitNeedle: string) {
  if (!digitNeedle || digitNeedle.length < 3 || !phone) return false;
  return phone.replace(/\D/g, '').includes(digitNeedle);
}

function customerMatches(
  store: DataStoreService,
  c: {
    name: string;
    contactName: string;
    email: string;
    phone: string;
    propertyId: string;
    lotIds: string[];
  },
  needle: string,
  digitNeedle: string,
) {
  if (
    c.name.toLowerCase().includes(needle) ||
    c.contactName.toLowerCase().includes(needle) ||
    c.email.toLowerCase().includes(needle) ||
    c.phone.toLowerCase().includes(needle)
  ) {
    return true;
  }
  if (yardLabel(store, c.propertyId).toLowerCase().includes(needle)) return true;
  if (
    propertyFullName(c.propertyId).toLowerCase().includes(needle) ||
    store.properties
      .find((p) => p.id === c.propertyId)
      ?.address.toLowerCase()
      .includes(needle)
  ) {
    return true;
  }
  for (const lotId of c.lotIds) {
    const num = store.lots.find((lot) => lot.id === lotId)?.number ?? '';
    if (num.toLowerCase().includes(needle)) return true;
  }
  return phoneMatch(c.phone, digitNeedle);
}