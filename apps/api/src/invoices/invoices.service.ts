import { Injectable, NotFoundException } from '@nestjs/common';
import { DataStoreService } from '../data/data-store.service.js';
import type {
  Invoice,
  InvoiceCollectionMethod,
  InvoiceLine,
} from '../data/seed.js';
import { QuickBooksService } from '../quickbooks/quickbooks.service.js';
import type { PatchInvoiceDto } from './patch-invoice.dto.js';

export type InvoiceRow = Invoice & {
  customerName: string;
  achEnabled: boolean;
  collectionMethod: InvoiceCollectionMethod;
  /** Staff-facing label for the collection path */
  collectionLabel: string;
  lines: InvoiceLine[];
};

@Injectable()
export class InvoicesService {
  constructor(
    private readonly store: DataStoreService,
    private readonly quickbooks: QuickBooksService,
  ) {}

  findAll(
    propertyId?: string,
    status?: Invoice['status'],
    collectionMethod?: InvoiceCollectionMethod,
  ) {
    const filterId =
      propertyId && propertyId !== 'all' ? propertyId : undefined;
    let list = this.store.invoices;
    if (filterId) {
      list = list.filter((i) => i.propertyId === filterId);
    }
    if (status) {
      list = list.filter((i) => i.status === status);
    }
    const rows = list.map((invoice) => this.enrich(invoice));
    if (collectionMethod) {
      return rows.filter((r) => r.collectionMethod === collectionMethod);
    }
    return rows;
  }

  private enrich(invoice: Invoice): InvoiceRow {
    const customer = this.store.customers.find(
      (c) => c.id === invoice.customerId,
    );
    const achEnabled = customer?.achEnabled ?? false;
    const collectionMethod: InvoiceCollectionMethod =
      invoice.collectionMethod ??
      (achEnabled ? 'ach_debit' : 'send_invoice');

    const lines = this.store.invoiceLinesFor(invoice.id);

    return {
      ...invoice,
      customerName: customer?.name ?? 'Unknown customer',
      achEnabled,
      collectionMethod,
      collectionLabel:
        collectionMethod === 'ach_debit'
          ? 'ACH debit (auto-pull)'
          : 'Send invoice',
      lines,
    };
  }

  async patch(id: string, dto: PatchInvoiceDto) {
    const before = this.store.invoiceById(id);
    if (!before) throw new NotFoundException('Invoice not found');

    let amount = dto.amount;
    if (dto.lines?.length) {
      amount =
        Math.round(
          dto.lines.reduce((sum, line) => sum + Number(line.amount || 0), 0) *
            100,
        ) / 100;
      this.store.replaceInvoiceLines(
        id,
        dto.lines.map((line) => ({
          description: line.description.trim(),
          itemType: line.itemType?.trim() || 'other',
          quantity: line.quantity,
          rate: line.rate,
          amount: line.amount,
        })),
      );
    }

    const patch: Partial<Invoice> = {
      dueDate: dto.dueDate,
      issuedAt: dto.issuedAt,
      status: dto.status,
      notes: dto.notes,
    };
    if (amount != null) patch.amount = amount;
    if (dto.balance != null) patch.balance = dto.balance;
    else if (amount != null && dto.balance == null) patch.balance = amount;

    patch.pmsUpdatedAt = new Date().toISOString();
    const row = this.store.patchInvoice(id, patch);
    if (!row) throw new NotFoundException('Invoice not found');

    let qbSync: { synced: boolean; skipped?: string; error?: string } | undefined;
    if (row.quickbooksId) {
      qbSync = await this.quickbooks.updateInvoiceInQb(id);
    }

    const hint = row.quickbooksId
      ? qbSync?.synced
        ? 'Invoice saved and synced to QuickBooks.'
        : qbSync?.error
          ? `Invoice saved in PMS. QuickBooks update failed: ${qbSync.error}`
          : 'Invoice saved in PMS. QuickBooks update skipped.'
      : 'Invoice saved in PMS only. Use Push pending to QB to create it in QuickBooks.';

    return {
      invoice: this.enrich(row),
      hint,
      qbSync,
    };
  }
}
