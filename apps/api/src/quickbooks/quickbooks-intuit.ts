import { randomBytes } from 'node:crypto';

const AUTH_BASE = 'https://appcenter.intuit.com/connect/oauth2';
const TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const SCOPE = 'com.intuit.quickbooks.accounting';

export type QuickBooksEnvironment = 'sandbox' | 'production';

export function quickBooksEnvironment(): QuickBooksEnvironment {
  const raw = (process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox').toLowerCase();
  return raw === 'production' ? 'production' : 'sandbox';
}

export function quickBooksRedirectUri(): string {
  const explicit = process.env.QUICKBOOKS_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  const base = (
    process.env.QUICKBOOKS_API_PUBLIC_URL ||
    process.env.API_PUBLIC_URL ||
    `http://localhost:${process.env.PORT ?? 4001}`
  ).replace(/\/$/, '');
  return `${base}/quickbooks/callback`;
}

export function staffUiBase(): string {
  return (
    process.env.STAFF_WEB_URL?.trim() ||
    process.env.WEB_URL?.trim() ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
}

export function newOAuthState() {
  return randomBytes(24).toString('hex');
}

export function buildAuthorizeUrl(state: string): string {
  const clientId = process.env.QUICKBOOKS_CLIENT_ID?.trim();
  if (!clientId) throw new Error('QUICKBOOKS_CLIENT_ID is not set');
  const redirectUri = quickBooksRedirectUri();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPE,
    state,
  });
  return `${AUTH_BASE}?${params}`;
}

export async function exchangeAuthorizationCode(code: string) {
  const clientId = process.env.QUICKBOOKS_CLIENT_ID?.trim();
  const clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('QuickBooks client id/secret is not configured');
  }
  const redirectUri = quickBooksRedirectUri();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok) {
    const detail = json.error_description || json.error || res.statusText;
    throw new Error(detail || 'Token exchange failed');
  }
  if (!json.refresh_token) {
    throw new Error('Intuit did not return a refresh token');
  }
  const expiresIn = Number(json.expires_in) || 3600;
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
  return {
    accessToken: json.access_token ?? '',
    refreshToken: json.refresh_token,
    accessTokenExpiresAt: expiresAt,
  };
}