import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

export const GOOGLE_OAUTH_TX_COOKIE = 'nutriai_oauth_tx';
export const GOOGLE_FIT_TX_COOKIE = 'nutriai_gfit_tx';
const OAUTH_TX_TTL_MS = 10 * 60 * 1000;

export interface GoogleOAuthConfig {
  configured: boolean;
  clientId: string;
  clientSecret: string;
}

export interface GoogleOAuthTxPayload {
  state: string;
  codeVerifier: string;
  returnTo: string;
  userId?: string;
  exp: number;
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';
  return {
    configured: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
  };
}

function getOAuthStateSecret(): string {
  const secret =
    process.env.OAUTH_STATE_SECRET?.trim() ||
    process.env.JWT_ACCESS_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('OAUTH_STATE_SECRET or JWT_ACCESS_SECRET must be set in production');
  }
  return 'nutriai-dev-oauth-state-signing-key-only';
}

/** Restricts redirect targets strictly to same-origin relative paths. */
export function sanitizeRelativeRedirect(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') {
    return '/';
  }
  const trimmed = raw.trim();
  if (!/^\/(?!\/|\\)[^\r\n]*$/.test(trimmed)) {
    return '/';
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost.local');
    if (parsed.origin !== 'http://localhost.local') {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

export function resolvePublicOrigin(request: NextRequest): string {
  const configured = process.env.AUTH_PUBLIC_ORIGIN?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const host = request.headers.get('host')?.trim();
  if (host && /^[A-Za-z0-9.:-]+$/.test(host)) {
    const proto =
      request.nextUrl.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https'
        ? 'https'
        : 'http';
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

export function createPkcePair(): {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
} {
  const state = crypto.randomBytes(32).toString('base64url');
  const codeVerifier = crypto.randomBytes(48).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return { state, codeVerifier, codeChallenge };
}

export function signOAuthTxCookie(
  data: Omit<GoogleOAuthTxPayload, 'exp'>,
  nowMs = Date.now(),
): string {
  const payload: GoogleOAuthTxPayload = {
    ...data,
    returnTo: sanitizeRelativeRedirect(data.returnTo),
    exp: nowMs + OAUTH_TX_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOAuthStateSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthTxCookie(
  rawCookie: string | undefined,
  expectedState: string | null,
  nowMs = Date.now(),
): GoogleOAuthTxPayload | null {
  if (!rawCookie || !expectedState) {
    return null;
  }
  const parts = rawCookie.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, sig] = parts;
  if (!encoded || !sig) {
    return null;
  }

  let expectedSig: string;
  try {
    expectedSig = crypto
      .createHmac('sha256', getOAuthStateSecret())
      .update(encoded)
      .digest('base64url');
  } catch {
    return null;
  }

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  let payload: GoogleOAuthTxPayload;
  try {
    payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as GoogleOAuthTxPayload;
  } catch {
    return null;
  }

  if (
    typeof payload?.state !== 'string' ||
    typeof payload?.codeVerifier !== 'string' ||
    typeof payload?.exp !== 'number' ||
    payload.exp <= nowMs
  ) {
    return null;
  }

  const stateBuf = Buffer.from(payload.state);
  const incomingBuf = Buffer.from(expectedState);
  if (
    stateBuf.length !== incomingBuf.length ||
    !crypto.timingSafeEqual(stateBuf, incomingBuf)
  ) {
    return null;
  }

  return {
    state: payload.state,
    codeVerifier: payload.codeVerifier,
    returnTo: sanitizeRelativeRedirect(payload.returnTo),
    ...(typeof payload.userId === 'string' ? { userId: payload.userId } : {}),
    exp: payload.exp,
  };
}
