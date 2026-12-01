import { BadRequestException, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import {
  PROPERTY_FULL_NAME,
  PHOENIX_925_FULL,
  QUICKBOOKS_COMPANIES,
  quickBooksIntuitAppName,
} from '../data/property-display.js';
import { DataStoreService } from '../data/data-store.service.js';
import {
  buildAuthorizeUrl,
  exchangeAuthorizationCode,
  newOAuthState,
  quickBooksEnvironment,
  quickBooksRedirectUri,
  staffUiBase,
} from './quickbooks-intuit.js';

@Injectable()
export class QuickBooksService {
  constructor(private readonly store: DataStoreService) {}

  private keysReady() {
    return Boolean(
      process.env.QUICKBOOKS_CLIENT_ID?.trim() &&
        process.env.QUICKBOOKS_CLIENT_SECRET?.trim(),
    );
  }

  status() {
    const ready = this.keysReady();
    const connections = this.store.quickBooksConnections();
    const devConnected = this.store.quickBooksDevConnected();
    const connected =
      connections.length > 0 ||
      devConnected ||
      (ready && Boolean(process.env.QUICKBOOKS_REALM_ID?.trim()));
    return {
      ready,
      connected,
      environment: quickBooksEnvironment(),
      redirectUri: quickBooksRedirectUri(),
      intuitAppName: quickBooksIntuitAppName(),
      connections: connections.map((row) => ({
        realmId: row.realmId,
        environment: row.environment,
        connectedAt: row.connectedAt,
      })),
      companies: QUICKBOOKS_COMPANIES.map((row) => ({
        yard:
          row.propertyId === 'elwood-925'
            ? PHOENIX_925_FULL
            : PROPERTY_FULL_NAME[row.propertyId] ?? row.company,
        company: row.company,
      })),
      message: connections.length
        ? `QuickBooks connected (${connections.length} compan${connections.length === 1 ? 'y' : 'ies'}).`
        : connected
          ? 'QuickBooks is connected for dev sync.'
          : ready
            ? 'Click Connect to sign in with Intuit (sandbox).'
            : devConnected
              ? 'QuickBooks connected for local dev sync.'
              : 'Waiting on dev keys from Nadia.',
    };
  }

  connectStart() {
    if (!this.keysReady()) {
      throw new BadRequestException('QuickBooks client id and secret are not set.');
    }
    const state = newOAuthState();
    this.store.setQuickBooksOAuthState(state);
    return {
      authorizeUrl: buildAuthorizeUrl(state),
      redirectUri: quickBooksRedirectUri(),
    };
  }

  async connectCallback(query: Record<string, string | undefined>, res: Response) {
    const base = `${staffUiBase()}/properties`;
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
      this.store.upsertQuickBooksConnection({
        realmId,
        refreshToken: tokens.refreshToken,
        accessToken: tokens.accessToken,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
        environment: quickBooksEnvironment(),
        connectedAt: new Date().toISOString().slice(0, 10),
      });
      res.redirect(`${base}?quickbooks=connected&realmId=${encodeURIComponent(realmId)}`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Token exchange failed';
      fail(reason);
    }
  }

  devConnect() {
    this.store.setQuickBooksDevConnected(true);
    return this.status();
  }
}