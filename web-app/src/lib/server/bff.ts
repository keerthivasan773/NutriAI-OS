import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export const ACCESS_TOKEN_COOKIE = 'nutriai_access_token';
export const REFRESH_TOKEN_COOKIE = 'nutriai_refresh_token';
export const USER_PROFILE_COOKIE = 'nutriai_user_profile';
export const AUTH_CHALLENGE_COOKIE = 'nutriai_auth_challenge';

export interface AuthChallengeCookiePayload {
  challengeId: string;
  purpose: 'EMAIL_REGISTER' | 'EMAIL_LOGIN' | 'GOOGLE_SIGNUP' | 'GOOGLE_SIGNIN';
  maskedEmail: string;
  isNewUser: boolean;
  expiresAt: string;
  returnTo: string;
  exp: number;
}

function getChallengeCookieSecret(): string {
  const secret =
    process.env.OAUTH_STATE_SECRET?.trim() ||
    process.env.JWT_ACCESS_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'OAUTH_STATE_SECRET or JWT_ACCESS_SECRET must be set in production',
    );
  }
  return 'nutriai-dev-challenge-cookie-key-only';
}

export function signAuthChallengeCookie(
  payload: Omit<AuthChallengeCookiePayload, 'exp'>,
  nowMs = Date.now(),
): string {
  const safeReturnTo =
    typeof payload.returnTo === 'string' &&
    /^\/(?!\/|\\)[^\r\n]*$/.test(payload.returnTo.trim())
      ? payload.returnTo.trim()
      : '/';

  const full: AuthChallengeCookiePayload = {
    ...payload,
    returnTo: safeReturnTo,
    exp: nowMs + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getChallengeCookieSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthChallengeCookie(
  rawCookie: string | undefined,
  nowMs = Date.now(),
): AuthChallengeCookiePayload | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  let expectedSig: string;
  try {
    expectedSig = crypto
      .createHmac('sha256', getChallengeCookieSecret())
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

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as AuthChallengeCookiePayload;
    if (
      typeof parsed?.challengeId !== 'string' ||
      typeof parsed?.purpose !== 'string' ||
      typeof parsed?.maskedEmail !== 'string' ||
      typeof parsed?.exp !== 'number' ||
      parsed.exp <= nowMs
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function attachAuthChallengeCookie(
  response: NextResponse,
  payload: Omit<AuthChallengeCookiePayload, 'exp'>,
) {
  response.cookies.set(AUTH_CHALLENGE_COOKIE, signAuthChallengeCookie(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 600,
  });
}

export function clearAuthChallengeCookie(response: NextResponse) {
  response.cookies.set(AUTH_CHALLENGE_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 0,
  });
}

export type UserRole = 'USER' | 'ADMIN';
export type PlanTier = 'FREE' | 'PRO';
export type AuthProvider = 'LOCAL' | 'GOOGLE';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  planTier: PlanTier;
  authProvider?: AuthProvider;
  hasPassword?: boolean;
  onboardingCompletedAt: string | null;
}

export interface RefreshedTokens {
  accessToken: string;
  refreshToken: string;
  user?: SessionUser | null;
}

const ALLOWED_PROXY_PREFIXES = new Set([
  'auth',
  'users',
  'nutrition',
  'workouts',
  'ai',
  'foods',
  'exercises',
  'activity',
  'progress',
  'habits',
  'recovery',
  'transformation',
  'meal-plans',
  'reports',
  'notifications',
  'wearables',
  'admin',
]);

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const globalForBff = globalThis as typeof globalThis & {
  __nutriaiInFlightRefreshes?: Map<string, Promise<RefreshedTokens | null>>;
};

const inFlightRefreshes =
  globalForBff.__nutriaiInFlightRefreshes ??
  new Map<string, Promise<RefreshedTokens | null>>();

if (!globalForBff.__nutriaiInFlightRefreshes) {
  globalForBff.__nutriaiInFlightRefreshes = inFlightRefreshes;
}

export function getBackendBaseUrl(): string {
  const configured = process.env.NUTRIAI_API_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

const isProduction = process.env.NODE_ENV === 'production';

export function normalizeSessionUser(raw: unknown): SessionUser | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.email !== 'string' ||
    typeof candidate.name !== 'string'
  ) {
    return null;
  }

  const role: UserRole = candidate.role === 'ADMIN' ? 'ADMIN' : 'USER';
  const planTier: PlanTier = candidate.planTier === 'PRO' ? 'PRO' : 'FREE';
  const authProvider: AuthProvider =
    candidate.authProvider === 'GOOGLE' ? 'GOOGLE' : 'LOCAL';
  const hasPassword =
    typeof candidate.hasPassword === 'boolean'
      ? candidate.hasPassword
      : authProvider !== 'GOOGLE';
  const onboardingCompletedAt =
    typeof candidate.onboardingCompletedAt === 'string' &&
    candidate.onboardingCompletedAt.length > 0
      ? candidate.onboardingCompletedAt
      : null;

  return {
    id: candidate.id,
    email: candidate.email,
    name: candidate.name,
    role,
    planTier,
    authProvider,
    hasPassword,
    onboardingCompletedAt,
  };
}

export function attachAuthCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken: string },
  user?: SessionUser,
) {
  response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 15,
  });

  response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  if (user) {
    const safeCookieUser: SessionUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      planTier: user.planTier,
      authProvider: user.authProvider ?? 'LOCAL',
      hasPassword:
        typeof user.hasPassword === 'boolean'
          ? user.hasPassword
          : user.authProvider !== 'GOOGLE',
      onboardingCompletedAt: user.onboardingCompletedAt,
    };

    response.cookies.set(USER_PROFILE_COOKIE, JSON.stringify(safeCookieUser), {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  response.cookies.delete(REFRESH_TOKEN_COOKIE);
  response.cookies.delete(USER_PROFILE_COOKIE);
}

export async function readSessionCookies() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
  const userRaw = cookieStore.get(USER_PROFILE_COOKIE)?.value ?? null;

  let user: SessionUser | null = null;
  if (userRaw) {
    try {
      const parsed: unknown = JSON.parse(userRaw);
      user = normalizeSessionUser(parsed);
    } catch {
      user = null;
    }
  }

  return { accessToken, refreshToken, user };
}

export function getJwtExpiryMs(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as { exp?: unknown };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return null;
    }
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, clockSkewSeconds = 10): boolean {
  const expiryMs = getJwtExpiryMs(token);
  if (expiryMs === null) {
    return true;
  }
  return Date.now() >= expiryMs - clockSkewSeconds * 1000;
}

export function validateCsrfOrigin(request: NextRequest): NextResponse | null {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return null;
  }

  const expectedHost = (
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    request.nextUrl.host
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return NextResponse.json(
      { error: { code: 'CSRF_FORBIDDEN', message: 'Cross-site mutation rejected' } },
      { status: 403 },
    );
  }

  const origin = request.headers.get('origin')?.trim();
  if (origin) {
    if (origin === 'null') {
      return NextResponse.json(
        { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Null request origin is not permitted' } },
        { status: 403 },
      );
    }
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!expectedHost || originHost !== expectedHost) {
        return NextResponse.json(
          { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Invalid request origin' } },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json(
        { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Malformed request origin' } },
        { status: 403 },
      );
    }
    return null;
  }

  const referer = request.headers.get('referer')?.trim();
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (!expectedHost || refererHost !== expectedHost) {
        return NextResponse.json(
          { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Invalid request referer' } },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json(
        { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Malformed request referer' } },
        { status: 403 },
      );
    }
  }

  return null;
}

export type ProxyPathValidationResult =
  | { ok: true; segments: string[] }
  | { ok: false; status: number; code: string; message: string };

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

export function validateProxyPath(
  segments: string[] | undefined,
  rawPathname?: string,
): ProxyPathValidationResult {
  if (rawPathname) {
    const normalizedRaw = rawPathname.toLowerCase();
    if (
      normalizedRaw.includes('..') ||
      normalizedRaw.includes('%2e') ||
      normalizedRaw.includes('%2f') ||
      normalizedRaw.includes('%5c') ||
      normalizedRaw.includes('\\') ||
      normalizedRaw.includes('\0')
    ) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PROXY_PATH',
        message: 'Path traversal or encoded separator is not allowed',
      };
    }
  }

  if (!Array.isArray(segments) || segments.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PROXY_PATH',
      message: 'API path is required',
    };
  }

  const validatedSegments: string[] = [];
  for (const rawSegment of segments) {
    if (typeof rawSegment !== 'string' || rawSegment.length === 0) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PROXY_PATH',
        message: 'Empty path segment is not allowed',
      };
    }

    let decodedSegment: string;
    try {
      decodedSegment = decodeURIComponent(rawSegment);
    } catch {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PROXY_PATH',
        message: 'Malformed path encoding',
      };
    }

    if (
      rawSegment === '.' ||
      rawSegment === '..' ||
      decodedSegment === '.' ||
      decodedSegment === '..' ||
      rawSegment.includes('..') ||
      decodedSegment.includes('..') ||
      rawSegment.includes('/') ||
      decodedSegment.includes('/') ||
      rawSegment.includes('\\') ||
      decodedSegment.includes('\\') ||
      rawSegment.includes('\0') ||
      decodedSegment.includes('\0') ||
      !SAFE_SEGMENT_REGEX.test(decodedSegment)
    ) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_PROXY_PATH',
        message: 'Invalid path segment',
      };
    }

    validatedSegments.push(decodedSegment);
  }

  if (!ALLOWED_PROXY_PREFIXES.has(validatedSegments[0])) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_PROXY_PATH',
      message: 'API route prefix is not allowlisted',
    };
  }

  return { ok: true, segments: validatedSegments };
}

function hashRefreshTokenKey(refreshToken: string): string {
  return crypto.createHash('sha256').update(refreshToken).digest('hex');
}

export async function refreshTokensWithBackend(
  refreshToken: string,
): Promise<RefreshedTokens | null> {
  const tokenKey = hashRefreshTokenKey(refreshToken);
  const existingFlight = inFlightRefreshes.get(tokenKey);
  if (existingFlight) {
    return existingFlight;
  }

  const refreshPromise = (async (): Promise<RefreshedTokens | null> => {
    const backendUrl = getBackendBaseUrl();
    try {
      const res = await fetch(`${backendUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      });

      if (!res.ok) {
        return null;
      }

      const payload = (await res.json()) as {
        data?: {
          accessToken?: string;
          refreshToken?: string;
          user?: unknown;
        };
      };
      const nextAccess = payload?.data?.accessToken;
      const nextRefresh = payload?.data?.refreshToken;

      if (!nextAccess || !nextRefresh) {
        return null;
      }

      return {
        accessToken: nextAccess,
        refreshToken: nextRefresh,
        user: normalizeSessionUser(payload?.data?.user),
      };
    } catch {
      return null;
    } finally {
      inFlightRefreshes.delete(tokenKey);
    }
  })();

  inFlightRefreshes.set(tokenKey, refreshPromise);
  return refreshPromise;
}
