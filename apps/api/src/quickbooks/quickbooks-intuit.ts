import { randomBytes } from 'node:crypto';

const AUTH_BASE = 'https://appcenter.intuit.com/connect/oauth2';
const TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const SCOPE = 'com.intuit.quickbooks.accounting';

export type QuickBooksEnvironment = 'sandbox' | 'production';

export function quickBooksEnvironment(): QuickBooksEnvironment {
  const raw = (process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox').toLowerCase();
  return raw === 'production' ? 'production' : 'sandbox';
}

/** Public URL Intuit must whitelist (exact match). */
export function quickBooksRedirectUri(): string {
  const explicit = process.env.QUICKBOOKS_REDIRECT_URI?.trim();
  if (explicit) return explicit;

  const apiPublic = (
    process.env.QUICKBOOKS_API_PUBLIC_URL ||
    process.env.API_PUBLIC_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  if (apiPublic) return `${apiPublic}/quickbooks/callback`;

  const staff = staffUiBase();
  if (staff && !/localhost|127\.0\.0\.1/i.test(staff)) {
    return `${staff}/api/quickbooks/callback`;
  }

  const port = process.env.PORT ?? 4001;
  return `http://localhost:${port}/quickbooks/callback`;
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

export function quickBooksApiHost(env: QuickBooksEnvironment = quickBooksEnvironment()) {
  return env === 'production'
    ? 'https://quickbooks.api.intuit.com'
    : 'https://sandbox-quickbooks.api.intuit.com';
}

function basicAuthHeader() {
  const clientId = process.env.QUICKBOOKS_CLIENT_ID?.trim();
  const clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('QuickBooks client id/secret is not configured');
  }
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`;
}

export async function refreshQuickBooksAccessToken(refreshToken: string) {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(),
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
    throw new Error(detail || 'Token refresh failed');
  }
  if (!json.access_token || !json.refresh_token) {
    throw new Error('Intuit did not return refreshed tokens');
  }
  const expiresIn = Number(json.expires_in) || 3600;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    accessTokenExpiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
  };
}

function qbFaultMessage(data: Record<string, unknown>, status: number) {
  const fault = data.Fault as
    | { Error?: Array<{ Message?: string; Detail?: string }> }
    | undefined;
  return (
    fault?.Error?.[0]?.Detail ||
    fault?.Error?.[0]?.Message ||
    `QuickBooks API error (${status})`
  );
}

export async function quickBooksPost<T>(opts: {
  realmId: string;
  accessToken: string;
  pathAndQuery: string;
  body: Record<string, unknown>;
  environment?: QuickBooksEnvironment;
  requestId?: string;
}): Promise<T> {
  const host = quickBooksApiHost(opts.environment);
  const url = `${host}/v3/company/${opts.realmId}/${opts.pathAndQuery}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${opts.accessToken}`,
  };
  if (opts.requestId) headers['Request-Id'] = opts.requestId.slice(0, 50);
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(opts.body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(qbFaultMessage(data, res.status));
  return data as T;
}

export async function quickBooksGet<T>(opts: {
  realmId: string;
  accessToken: string;
  pathAndQuery: string;
  environment?: QuickBooksEnvironment;
}): Promise<T> {
  const host = quickBooksApiHost(opts.environment);
  const url = `${host}/v3/company/${opts.realmId}/${opts.pathAndQuery}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${opts.accessToken}`,
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(qbFaultMessage(data, res.status));
  return data as T;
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