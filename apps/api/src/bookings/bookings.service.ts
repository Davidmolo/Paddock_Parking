import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataStoreService } from '../data/data-store.service.js';
import type {
  Booking,
  BookingCondition,
  BookingDecision,
  BookingProductType,
  BookingVehicle,
  BookingWizardStep,
  LotType,
} from '../data/seed.js';
import { LOT_TYPE_LABELS } from '../data/seed.js';
import {
  sendBookingNote,
  sendPendingDigestEmail,
  sendPortalInviteEmail,
} from '../mail/send-portal-invite.js';
import { mirrorLot } from '../yards/yard-store.js';

@Injectable()
export class BookingsService {
  constructor(private readonly store: DataStoreService) {}

  findAll(propertyId?: string) {
    let list = this.store.bookings;
    if (propertyId && propertyId !== 'all') {
      list = list.filter((b) => b.propertyId === propertyId);
    }
    return list.map((b) => this.enrich(b));
  }

  /** Items still owed from “submit later” on Book Now */
  complianceQueue() {
    const items: Array<{
      bookingId: string;
      customerName: string;
      email: string;
      propertyId: string;
      propertyName?: string;
      kind: 'vehicle_plate' | 'documents';
      detail: string;
      wizardStep?: BookingWizardStep;
    }> = [];

    for (const b of this.store.bookings) {
      if (b.status === 'cancelled') continue;
      const property = this.store.properties.find((p) => p.id === b.propertyId);
      for (const v of b.vehicles ?? []) {
        if (v.submitLater || !v.licensePlate.trim()) {
          items.push({
            bookingId: b.id,
            customerName: b.customerName,
            email: b.email,
            propertyId: b.propertyId,
            propertyName: property?.name,
            kind: 'vehicle_plate',
            detail: `${v.make || 'Vehicle'} ${v.truckNumber || ''} — plate pending`,
            wizardStep: b.wizardStep,
          });
        }
      }
      if (b.docsSubmitLater) {
        items.push({
          bookingId: b.id,
          customerName: b.customerName,
          email: b.email,
          propertyId: b.propertyId,
          propertyName: property?.name,
          kind: 'documents',
          detail: 'ID / insurance docs marked submit later',
          wizardStep: b.wizardStep,
        });
      }
    }
    return items;
  }

  create(input: {
    propertyId: string;
    lotType: LotType;
    customerName: string;
    email: string;
    phone: string;
    monthlyRate?: number;
    notes?: string;
    productType?: BookingProductType;
    spotCount?: number;
    acreSize?: number;
    storageDescription?: string;
    leaseStart?: string;
    vehicles?: BookingVehicle[];
    docsSubmitLater?: boolean;
    wizardStep?: BookingWizardStep;
    paymentMethod?: 'card' | 'ach' | 'pending';
    autoPullAgreed?: boolean;
    lotId?: string;
    lotIds?: string[];
    referredBy?: string;
    lesseeName?: string;
    lesseeSignature?: string;
    guarantorName?: string;
    guarantorSignature?: string;
    signatureDate?: string;
  }) {
    const booking: Booking = {
      id: `bk${Date.now()}`,
      propertyId: input.propertyId,
      lotType: input.lotType,
      customerName: input.customerName,
      email: input.email,
      phone: input.phone,
      monthlyRate: input.monthlyRate,
      notes: input.notes ?? 'From Book Now',
      status:
        input.paymentMethod && input.paymentMethod !== 'pending'
          ? 'reserved'
          : 'new',
      createdAt: new Date().toISOString().slice(0, 10),
      productType: input.productType,
      spotCount: input.spotCount,
      acreSize: input.acreSize,
      storageDescription: input.storageDescription,
      leaseStart: input.leaseStart,
      vehicles: input.vehicles,
      docsSubmitLater: input.docsSubmitLater,
      wizardStep: input.wizardStep ?? 4,
      paymentMethod: input.paymentMethod ?? 'pending',
      autoPullAgreed: input.autoPullAgreed ?? false,
      autoPullWaived: false,
      lotId: input.lotId,
      lotIds: input.lotIds?.length
        ? [...new Set(input.lotIds)]
        : input.lotId
          ? [input.lotId]
          : undefined,
      referredBy: input.referredBy,
      lesseeName: input.lesseeName,
      lesseeSignature: input.lesseeSignature,
      guarantorName: input.guarantorName,
      guarantorSignature: input.guarantorSignature,
      signatureDate: input.signatureDate,
      /** FMS: lands as Pending for staff review */
      decision: 'pending',
      portalStatus: 'not_invited',
    };
    this.store.bookings.unshift(booking);
    return this.enrich(booking);
  }

  patch(
    id: string,
    body: { autoPullWaived?: boolean; paymentMethod?: 'card' | 'ach' },
  ) {
    const booking = this.store.bookings.find((b) => b.id === id);
    if (!booking) throw new NotFoundException(`Booking ${id} not found`);
    const customer = booking.customerId
      ? this.store.customers.find((item) => item.id === booking.customerId)
      : undefined;
    if (body.autoPullWaived != null) {
      booking.autoPullWaived = body.autoPullWaived;
      if (customer) {
        customer.autoPull = !body.autoPullWaived;
        this.markCustomerInvoices(customer.id, body.autoPullWaived ? 'send_invoice' : 'ach_debit');
      }
    }
    if (body.paymentMethod) {
      booking.paymentMethod = body.paymentMethod;
      if (customer) {
        customer.payMethod = body.paymentMethod;
        customer.achEnabled = body.paymentMethod === 'ach';
      }
    }
    return this.enrich(booking);
  }

  private markCustomerInvoices(customerId: string, method: 'ach_debit' | 'send_invoice') {
    for (const invoice of this.store.invoices) {
      if (invoice.customerId === customerId && invoice.balance > 0) {
        invoice.collectionMethod = method;
      }
    }
  }

  /**
   * FMS Onboarding Profiles: staff decide once —
   * approve | conditional | deny.
   */
  async decide(
    id: string,
    body: {
      decision: 'approve' | 'conditional' | 'deny';
      lotId?: string;
      conditions?: BookingCondition[];
      notes?: string;
      giveGateCode?: boolean;
    },
  ) {
    const booking = this.store.bookings.find((b) => b.id === id);
    if (!booking) throw new NotFoundException(`Booking ${id} not found`);

    const current = booking.decision ?? this.inferDecision(booking);
    if (current !== 'pending') {
      throw new BadRequestException(
        'A decision was already made on this application.',
      );
    }

    if (body.decision === 'deny') {
      booking.decision = 'denied';
      booking.status = 'cancelled';
      booking.decidedAt = new Date().toISOString().slice(0, 10);
      const paid =
        (booking.wizardStep ?? 0) >= 4 &&
        booking.paymentMethod &&
        booking.paymentMethod !== 'pending';
      if (paid) {
        booking.paymentRefunded = true;
        booking.refundNote = `Refund queued to ${booking.paymentMethod} (dev).`;
        this.store.payments.unshift({
          id: `pay-ref-${Date.now()}`,
          customerId: booking.customerId ?? `guest-${booking.id}`,
          amount: -(booking.monthlyRate ?? 0),
          method: booking.paymentMethod === 'ach' ? 'ach' : 'card',
          status: 'refunded',
          paidAt: new Date().toISOString().slice(0, 10),
          reference: `REFUND-${booking.id}`,
        });
      }
      booking.decisionNotes = [
        body.notes,
        paid ? booking.refundNote : undefined,
        'Denied. The customer is emailed.',
      ]
        .filter(Boolean)
        .join(' · ');
      await this.emailDecision(booking, false);
      return {
        booking: this.enrich(booking),
        customerId: undefined as string | undefined,
        lotId: undefined as string | undefined,
      };
    }

    if (!body.lotId) {
      throw new BadRequestException(
        'Pick a yard space (lot) before approving.',
      );
    }

    const lot = this.store.lots.find((l) => l.id === body.lotId);
    if (!lot) {
      throw new BadRequestException(`Lot ${body.lotId} not found.`);
    }
    if (lot.propertyId !== booking.propertyId) {
      throw new BadRequestException(
        'That space is on a different yard than this application.',
      );
    }
    if (lot.status !== 'available' && lot.status !== 'available_soon') {
      throw new BadRequestException(
        `Space #${lot.number} is ${lot.status.replace('_', ' ')} — pick an available lot.`,
      );
    }

    let conditions = body.conditions ?? [];
    if (body.decision === 'conditional' && conditions.length === 0) {
      // FMS: if none picked, record all three — we use parking-relevant defaults
      conditions = ['prepaid', 'coi_pending', 'deposit_hold'];
    }

    const converted = this.convert(id, body.lotId, body.giveGateCode !== false);
    const updated = this.store.bookings.find((b) => b.id === id)!;
    updated.decision =
      body.decision === 'conditional' ? 'conditional' : 'approved';
    updated.conditions = conditions;
    updated.decidedAt = new Date().toISOString().slice(0, 10);
    const customer = this.store.customers.find(
      (c) => c.id === converted.customerId,
    );
    const ready = Boolean(customer?.portalPassword);
    updated.decisionNotes =
      body.notes ??
      (body.decision === 'conditional'
        ? `Conditionally approved: ${conditions.join(', ')}`
        : ready
          ? 'Approved. The customer can see this booking in the portal.'
          : 'Approved. Send the portal invite when you are ready.');
    updated.portalStatus = ready ? 'active' : 'not_invited';
    if (ready) await this.emailDecision(updated, true);
    if (customer && conditions.length) {
      customer.notes = [
        customer.notes,
        `Onboarding conditions: ${conditions.join(', ')}`,
      ]
        .filter(Boolean)
        .join(' · ');
      if (conditions.includes('coi_pending')) {
        customer.insuranceOk = false;
      }
    }

    return {
      booking: this.enrich(updated),
      customerId: converted.customerId,
      lotId: converted.lotId,
    };
  }

  /** Email a set-password link, same idea as the Phoenix portal invite. */
  async invitePortal(id: string) {
    const booking = this.store.bookings.find((b) => b.id === id);
    if (!booking) throw new NotFoundException(`Booking ${id} not found`);
    if (!booking.customerId) {
      throw new BadRequestException(
        'Approve the application before sending a portal invite.',
      );
    }
    if (booking.portalStatus === 'active') {
      return this.enrich(booking);
    }
    const customer = this.store.customers.find(
      (c) => c.id === booking.customerId,
    );
    if (!customer?.email?.includes('@')) {
      throw new BadRequestException(
        'This customer needs an email address before a portal invite can be sent.',
      );
    }

    const resent = booking.portalStatus === 'invited';
    const token = randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const previousToken = customer.portalInviteToken;
    const previousExpires = customer.portalInviteExpiresAt;
    customer.portalInviteToken = token;
    customer.portalInviteExpiresAt = expires.toISOString();

    const appUrl = (
      process.env.APP_URL || 'https://www.phoenixstorageyards.com'
    ).replace(/\/$/, '');
    const inviteUrl = `${appUrl}/portal?token=${encodeURIComponent(token)}&email=${encodeURIComponent(customer.email)}`;

    try {
      await sendPortalInviteEmail({
        to: customer.email,
        name: customer.contactName || customer.name,
        inviteUrl,
        expiresAt: expires,
      });
    } catch (err) {
      customer.portalInviteToken = previousToken;
      customer.portalInviteExpiresAt = previousExpires;
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Could not send the invite email.',
      );
    }

    booking.portalStatus = 'invited';
    booking.decisionNotes = [
      booking.decisionNotes,
      resent
        ? `Portal invitation re-sent to ${customer.email}.`
        : `Portal invitation emailed to ${customer.email}.`,
    ]
      .filter(Boolean)
      .join(' · ');
    return this.enrich(booking);
  }

  convert(id: string, lotId: string, giveGateCode = true) {
    const booking = this.store.bookings.find((b) => b.id === id);
    if (!booking) throw new NotFoundException(`Booking ${id} not found`);
    const chosen = this.store.lots.find((l) => l.id === lotId);
    if (!chosen) throw new NotFoundException(`Lot ${lotId} not found`);
    if (chosen.propertyId !== booking.propertyId) {
      throw new BadRequestException(
        'That space is on a different yard than this application.',
      );
    }
    if (chosen.status !== 'available' && chosen.status !== 'available_soon') {
      throw new BadRequestException(
        `Space #${chosen.number} is ${chosen.status.replace('_', ' ')} — pick an available lot.`,
      );
    }
    const lots = [chosen];
    for (const item of booking.lotIds ?? []) {
      if (lots.some((lot) => lot.id === item)) continue;
      const lot = this.store.lots.find((row) => row.id === item);
      if (!lot || lot.propertyId !== booking.propertyId) continue;
      if (lot.status !== 'available' && lot.status !== 'available_soon') continue;
      lots.push(lot);
    }

    const email = booking.email.trim().toLowerCase();
    const existing = this.store.customers.find(
      (customer) => customer.email.toLowerCase() === email,
    );
    const customerId = existing?.id ?? `c${Date.now()}`;
    const start = booking.leaseStart ?? new Date().toISOString().slice(0, 10);
    if (existing) {
      for (const lot of lots) {
        if (!existing.lotIds.includes(lot.id)) existing.lotIds.push(lot.id);
      }
      if (giveGateCode && !existing.gateCode) {
        existing.gateCode = String(Math.floor(1000 + Math.random() * 9000));
      }
      if (
        booking.autoPullAgreed &&
        !booking.autoPullWaived &&
        !existing.achAuthOnFile
      ) {
        existing.achAuthOnFile = true;
        existing.achAuthSignedAt = booking.createdAt;
        existing.achAuthSource = 'signup';
      }
    } else {
      this.store.customers.unshift({
        id: customerId,
        name: booking.customerName,
        contactName: booking.customerName,
        email: booking.email,
        phone: booking.phone,
        propertyId: booking.propertyId,
        contractType: 'month_to_month',
        paymentStatus: 'current',
        balanceDue: 0,
        securityDeposit: booking.monthlyRate ?? chosen.monthlyRate,
        leaseStatus: 'Pending setup',
        insuranceOk: false,
        achEnabled:
          booking.autoPullWaived
            ? false
            : Boolean(booking.autoPullAgreed) ||
              booking.paymentMethod === 'ach',
        gateCode: giveGateCode
          ? String(Math.floor(1000 + Math.random() * 9000))
          : '',
        isActive: true,
        lotIds: lots.map((lot) => lot.id),
        leaseStart: start,
        createdAt: new Date().toISOString().slice(0, 10),
        documents: [],
        notes: booking.autoPullWaived
          ? 'Approved from onboarding — autopull turned off by staff'
          : 'Approved from onboarding application',
        achAuthOnFile: Boolean(booking.autoPullAgreed) && !booking.autoPullWaived,
        achAuthSignedAt:
          booking.autoPullAgreed && !booking.autoPullWaived
            ? booking.createdAt
            : undefined,
        achAuthSource:
          booking.autoPullAgreed && !booking.autoPullWaived ? 'signup' : undefined,
      });
    }

    for (const lot of lots) {
      lot.status = 'occupied';
      lot.customerId = customerId;
      if (lots.length === 1 && booking.monthlyRate) lot.monthlyRate = booking.monthlyRate;
      mirrorLot(this.store, lot);
    }

    const lease = this.store.leases.find(
      (item) =>
        item.direction === 'tenant' &&
        item.customerId === customerId &&
        item.propertyId === booking.propertyId,
    );
    if (lease) {
      for (const lot of lots) {
        if (lease.lotNumbers.includes(lot.number)) continue;
        lease.lotNumbers.push(lot.number);
        lease.monthlyRent += lot.monthlyRate;
      }
    } else {
      const renewal = new Date(start);
      renewal.setFullYear(renewal.getFullYear() + 1);
      this.store.leases.unshift({
        id: `ls${Date.now()}`,
        direction: 'tenant',
        customerId,
        propertyId: booking.propertyId,
        lotNumbers: lots.map((lot) => lot.number),
        startDate: start,
        renewalDate: renewal.toISOString().slice(0, 10),
        notificationLeadDays: 30,
        monthlyRent:
          booking.monthlyRate ??
          lots.reduce((sum, lot) => sum + lot.monthlyRate, 0),
        status: 'pending',
        stage: 'not_contacted',
        achEnabled:
          booking.autoPullWaived
            ? false
            : Boolean(booking.autoPullAgreed) ||
              booking.paymentMethod === 'ach',
        notes:
          'Created from onboarding — awaiting COI with correct additional insured',
      });
    }

    booking.status = 'converted';
    booking.lotId = chosen.id;
    booking.lotIds = lots.map((lot) => lot.id);
    booking.customerId = customerId;
    booking.wizardStep = booking.wizardStep ?? 5;
    if (!booking.decision || booking.decision === 'pending') {
      booking.decision = 'approved';
      booking.decidedAt = new Date().toISOString().slice(0, 10);
    }
    if (!booking.portalStatus) booking.portalStatus = 'not_invited';

    return { booking: this.enrich(booking), customerId, lotId: chosen.id };
  }

  private inferDecision(b: Booking): BookingDecision {
    if (b.decision) return b.decision;
    if (b.status === 'converted') return 'approved';
    if (b.status === 'cancelled') return 'denied';
    return 'pending';
  }

  private enrich(b: Booking) {
    const property = this.store.properties.find((p) => p.id === b.propertyId);
    const customer = b.customerId
      ? this.store.customers.find((c) => c.id === b.customerId)
      : undefined;
    const missingPlates = (b.vehicles ?? []).filter(
      (v) => v.submitLater || !v.licensePlate.trim(),
    ).length;
    const decision = this.inferDecision(b);
    const step = b.wizardStep ?? 1;
    const {
      lesseeSignature: _lesseeSignature,
      guarantorSignature: _guarantorSignature,
      ...booking
    } = b;
    return {
      ...booking,
      decision,
      portalStatus: customer?.portalPassword ? 'active' : b.portalStatus ?? 'not_invited',
      portalReady: Boolean(customer?.portalPassword),
      lotNumbers: (b.lotIds ?? (b.lotId ? [b.lotId] : []))
        .map((id) => this.store.lots.find((lot) => lot.id === id)?.number)
        .filter((number): number is string => Boolean(number)),
      gateCode: customer?.gateCode,
      lotTypeLabel: LOT_TYPE_LABELS[b.lotType],
      propertyName: property?.name,
      missingPlates,
      compliancePending: missingPlates > 0 || !!b.docsSubmitLater,
      /** FMS-style labels for UI */
      decisionLabel:
        decision === 'pending'
          ? 'Pending'
          : decision === 'approved'
            ? 'Approved'
            : decision === 'conditional'
              ? 'Conditionally approved'
              : 'Denied',
      stepLabel: stepLabel(step),
      stepsComplete: Math.min(step, 4),
    };
  }

  /** One email per day listing every pending onboarding profile (David 28 Nov). */
  async sendPendingDigest() {
    const rows = this.store.bookings.filter((b) => {
      const d = b.decision ?? this.inferDecision(b);
      return d === 'pending' || d === 'conditional';
    });
    if (rows.length === 0) {
      return { sent: false, count: 0, reason: 'none_pending' as const };
    }
    if (this.store.pendingDigestSentToday()) {
      return { sent: false, count: rows.length, reason: 'already_today' as const };
    }
    const staff =
      process.env.OPS_DIGEST_EMAIL?.trim() || 'david@paddockparking.com';
  const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const lines = rows.map(
      (b) =>
        `${b.customerName} · ${b.phone} · ${LOT_TYPE_LABELS[b.lotType]}${b.storageDescription ? ` · ${b.storageDescription}` : ''}`,
    );
    try {
      await sendPendingDigestEmail({
        to: staff,
        count: rows.length,
        lines,
        bookingsUrl: `${appUrl}/bookings?filter=pending`,
      });
    } catch (err) {
      console.info(
        `[digest] pending onboarding (${rows.length}) — mail skipped: ${err instanceof Error ? err.message : err}`,
      );
    }
    this.store.markPendingDigestSent();
    return { sent: true, count: rows.length, reason: 'ok' as const };
  }

  private async emailDecision(booking: Booking, approved: boolean) {
    const hasOthers = this.store.bookings.some(
      (item) =>
        item.id !== booking.id &&
        item.email.toLowerCase() === booking.email.toLowerCase() &&
        (item.decision === 'approved' || item.decision === 'conditional'),
    );
    try {
      await sendBookingNote({
        to: booking.email,
        name: booking.customerName,
        approved,
        hasOthers,
      });
    } catch {
      booking.decisionNotes = [booking.decisionNotes, 'The email could not be sent.']
        .filter(Boolean)
        .join(' · ');
    }
  }
}

function stepLabel(step: BookingWizardStep): string {
  switch (step) {
    case 1:
      return '1 · Get started';
    case 2:
      return '2 · Business / lease';
    case 3:
      return '3 · Verify & pay';
    case 4:
      return '4 · Review & sign';
    case 5:
      return 'Submitted';
    default:
      return `Step ${step}`;
  }
}
