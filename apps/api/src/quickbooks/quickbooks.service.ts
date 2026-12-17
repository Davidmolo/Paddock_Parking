import { BadRequestException, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import {
  catalogEntry,
  catalogToPropertyRow,
  liveCatalogEntries,
  quickBooksYardsFromLands,
} from '../data/property-catalog.js';
import { quickBooksIntuitAppName } from '../data/property-display.js';
import { DataStoreService } from '../data/data-store.service.js';
import {
  buildAuthorizeUrl,
  exchangeAuthorizationCode,
  newOAuthState,
  quickBooksEnvironment,
  quickBooksRedirectUri,
  staffUiBase,
} from './quickbooks-intuit.js';
import {
  parseQuickBooksSyncCron,
  quickBooksSyncCronExpression,
  syncInvoicesForConnection,
} from './quickbooks-invoice-sync.js';
import {
  pushInvoiceToQuickBooks,
  pushPendingInvoicesToQuickBooks,
  updateInvoiceInQuickBooks,
} from './quickbooks-invoice-push.js';

@Injectable()
export class QuickBooksService {
  constructor(private readonly store: DataStoreService) {}

  private keysReady() {
    return Boolean(
      process.env.QUICKBOOKS_CLIENT_ID?.trim() &&
        process.env.QUICKBOOKS_CLIENT_SECRET?.trim(),
    );
  }

  private landById() {
    return new Map(
      this.store.catalogAndCustomProperties().map((p) => [p.id, p]),
    );
  }

  status() {
    this.store.dedupeQuickBooksConnections();
    const ready = this.keysReady();
    const connections = this.store.quickBooksConnections();
    const devConnected = this.store.quickBooksDevConnected();
    const connected = connections.length > 0;
    const syncCron = quickBooksSyncCronExpression();
    const autoSyncEnabled =
      String(process.env.QUICKBOOKS_SYNC_ENABLED ?? 'true').toLowerCase() !==
        'false' && ready;
    const lastSummary = connections
      .map((c) => c.lastSyncSummary)
      .filter(Boolean)
      .slice(-1)[0];
    const liveLands = liveCatalogEntries().map((entry) =>
      catalogToPropertyRow(entry),
    );
    const yards = quickBooksYardsFromLands(liveLands);
    const lands = this.landById();
    const assigned = connections.filter((c) => c.propertyId?.trim());
    const unassigned = connections.filter((c) => !c.propertyId?.trim());
    return {
      ready,
      connected,
      environment: quickBooksEnvironment(),
      redirectUri: quickBooksRedirectUri(),
      intuitAppName: quickBooksIntuitAppName(),
      autoSyncEnabled,
      autoSyncCron: syncCron,
      lastSyncSummary: lastSummary ?? '',
      yards,
      connections: connections.map((row) => ({
        realmId: row.realmId,
        propertyId: row.propertyId,
        yardShortName: row.propertyId
          ? (lands.get(row.propertyId)?.name ??
            catalogEntry(row.propertyId)?.shortName)
          : undefined,
        environment: row.environment,
        connectedAt: row.connectedAt,
        lastSyncAt: row.lastSyncAt,
        lastSyncSummary: row.lastSyncSummary,
      })),
      companies: yards
        .filter((row) => row.company)
        .map((row) => ({
          propertyId: row.propertyId,
          yard: row.shortName,
          company: row.company,
        })),
      unassignedConnections: unassigned.length,
      message: !ready
        ? devConnected
          ? 'Local dev mode is on (no live QuickBooks). Add Intuit keys on the server.'
          : 'QuickBooks client keys are missing on this server. Add QUICKBOOKS_CLIENT_ID and QUICKBOOKS_CLIENT_SECRET to apps/api/.env, then reload the API.'
        : assigned.length >= yards.length
          ? `QuickBooks connected for all ${yards.length} yards.`
          : assigned.length
            ? `${assigned.length} of ${yards.length} yards connected.${unassigned.length ? ` Disconnect ${unassigned.length} unassigned compan${unassigned.length === 1 ? 'y' : 'ies'} below, then use Connect on each yard.` : ''}`
            : unassigned.length
              ? `Disconnect ${unassigned.length} old unassigned compan${unassigned.length === 1 ? 'y' : 'ies'}, then use Connect on each yard row.`
              : 'Click Connect on each yard below to sign in with that yard’s QuickBooks company.',
    };
  }

  connectStart(propertyId?: string) {
    if (!this.keysReady()) {
      throw new BadRequestException('QuickBooks client id and secret are not set.');
    }
    const id = propertyId?.trim();
    if (!id || !this.landById().has(id)) {
      throw new BadRequestException(
        'Choose a yard on Settings → QuickBooks before connecting.',
      );
    }
    const state = newOAuthState();
    this.store.setQuickBooksOAuthState(state, id);
    return {
      authorizeUrl: buildAuthorizeUrl(state),
      redirectUri: quickBooksRedirectUri(),
    };
  }

  async connectCallback(query: Record<string, string | undefined>, res: Response) {
    const base = `${staffUiBase()}/settings`;
    const fail = (reason: string) => {
      res.redirect(`${base}?quickbooks=error&reason=${encodeURIComponent(reason)}`);
    };
    const code = query.code?.trim();
    const state = query.state?.trim();
    const realmId = query.realmId?.trim();
    if (query.error) {
      fail(query.error);
      return;
    }
    if (!code || !state || !realmId) {
      fail('missing_code');
      return;
    }
    if (!this.store.validateQuickBooksOAuthState(state)) {
      fail('invalid_state');
      return;
    }
    try {
      const tokens = await exchangeAuthorizationCode(code);
      const propertyId = this.store.consumeQuickBooksOAuthPropertyId();
      this.store.upsertQuickBooksConnection({
        realmId,
        propertyId,
        refreshToken: tokens.refreshToken,
        accessToken: tokens.accessToken,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
        environment: quickBooksEnvironment(),
        connectedAt: new Date().toISOString().slice(0, 10),
      });
      const qs = new URLSearchParams({ quickbooks: 'connected', realmId });
      if (propertyId) qs.set('propertyId', propertyId);
      res.redirect(`${base}?${qs.toString()}`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Token exchange failed';
      fail(reason);
    }
  }

  devConnect() {
    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException(
        'Dev QuickBooks connect is disabled in production. Use Connect on each yard.',
      );
    }
    this.store.setQuickBooksDevConnected(true);
    return this.status();
  }

  async syncInvoices(propertyId?: string) {
    if (!this.keysReady()) {
      throw new BadRequestException('QuickBooks client id and secret are not set.');
    }
    const all = this.store.quickBooksConnections();
  const targets = propertyId?.trim()
      ? all.filter((c) => c.propertyId === propertyId.trim())
      : all;
    if (!targets.length) {
      throw new BadRequestException(
        propertyId
          ? 'No QuickBooks connection for this yard.'
          : 'Connect QuickBooks for at least one yard in Settings.',
      );
    }

    const results: Array<{
      realmId: string;
      ok: boolean;
      summary?: string;
      error?: string;
    }> = [];
    let summary = '';

    for (const conn of targets) {
      try {
        const result = await syncInvoicesForConnection(this.store, conn);
        summary = result.summary;
        results.push({ realmId: conn.realmId, ok: true, summary: result.summary });
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        results.push({ realmId: conn.realmId, ok: false, error });
      }
    }

    const ok = results.filter((r) => r.ok);
    const failures = results.filter((r) => !r.ok);
    const combined =
      ok.map((r) => r.summary).filter(Boolean).join(' · ') ||
      failures.map((r) => r.error).filter(Boolean).join(' · ') ||
      'Sync finished';

    return {
      summary: targets.length === 1 ? summary || combined : combined,
      errors: failures.length ? failures : undefined,
      results,
      syncIntervalMinutes: parseQuickBooksSyncCron()
        ? (parseQuickBooksSyncCron() ?? 0) / 60_000
        : null,
    };
  }

  async pushPending(propertyId?: string) {
    if (!this.keysReady()) {
      throw new BadRequestException('QuickBooks client id and secret are not set.');
    }
    return pushPendingInvoicesToQuickBooks(this.store, propertyId?.trim());
  }

  async pushInvoice(invoiceId: string) {
    if (!this.keysReady()) {
      throw new BadRequestException('QuickBooks client id and secret are not set.');
    }
    return pushInvoiceToQuickBooks(this.store, invoiceId.trim());
  }

  async updateInvoiceInQb(invoiceId: string) {
    if (!this.keysReady()) {
      throw new BadRequestException('QuickBooks client id and secret are not set.');
    }
    return updateInvoiceInQuickBooks(this.store, invoiceId.trim());
  }

  disconnect(realmId: string) {
    if (!realmId?.trim()) {
      throw new BadRequestException('realmId is required');
    }
    const removed = this.store.removeQuickBooksConnection(realmId.trim());
    if (!removed) {
      throw new BadRequestException('QuickBooks connection not found');
    }
    return { ok: true };
  }
}