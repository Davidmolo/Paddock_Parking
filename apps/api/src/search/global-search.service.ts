import { Injectable } from '@nestjs/common';
import { DataStoreService } from '../data/data-store.service.js';

export type GlobalSearchHit = {
  kind: 'customer' | 'invoice' | 'booking' | 'collection';
  id: string;
  label: string;
  detail: string;
  path: string;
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
    const customers: GlobalSearchHit[] = [];
    const invoices: GlobalSearchHit[] = [];
    const bookings: GlobalSearchHit[] = [];
    const collections: GlobalSearchHit[] = [];

    for (const c of this.store.customers) {
      if (PRACTICE.has(c.id)) continue;
      if (filterId && c.propertyId !== filterId) continue;
      if (!customerMatches(c, needle, digitNeedle)) continue;
      customers.push({
        kind: 'customer',
        id: c.id,
        label: c.name,
        detail: [c.contactName, c.email, c.phone].filter(Boolean).join(' · '),
        path: `/customers/${c.id}`,
      });
      if (customers.length >= MAX) break;
    }

    for (const inv of this.store.invoices) {
      if (filterId && inv.propertyId !== filterId) continue;
      const customer = this.store.customers.find((c) => c.id === inv.customerId);
      const name = customer?.name ?? '';
      const blob = `${inv.number} ${inv.status} ${name} ${customer?.email ?? ''}`.toLowerCase();
      if (!blob.includes(needle) && !phoneMatch(customer?.phone, digitNeedle)) continue;
      invoices.push({
        kind: 'invoice',
        id: inv.id,
        label: `Invoice ${inv.number}`,
        detail: name || 'Unknown customer',
        path: '/invoices',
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
        detail: [b.email, b.phone, b.status].filter(Boolean).join(' · '),
        path: '/bookings',
      });
      if (bookings.length >= MAX) break;
    }

    for (const row of this.store.collections) {
      const customer = this.store.customers.find((c) => c.id === row.customerId);
      if (!customer || PRACTICE.has(customer.id)) continue;
      if (filterId && customer.propertyId !== filterId) continue;
      if (!customerMatches(customer, needle, digitNeedle)) continue;
      collections.push({
        kind: 'collection',
        id: row.id,
        label: customer.name,
        detail: `Aging · ${row.stage}`,
        path: '/collections',
      });
      if (collections.length >= MAX) break;
    }

    return [...customers, ...bookings, ...invoices, ...collections].slice(0, 24);
  }
}

function phoneMatch(phone: string | undefined, digitNeedle: string) {
  if (!digitNeedle || digitNeedle.length < 3 || !phone) return false;
  return phone.replace(/\D/g, '').includes(digitNeedle);
}

function customerMatches(
  c: { name: string; contactName: string; email: string; phone: string },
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
  return phoneMatch(c.phone, digitNeedle);
}