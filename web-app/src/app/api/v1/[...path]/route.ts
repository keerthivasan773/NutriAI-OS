import { NextRequest, NextResponse } from 'next/server';

export const preferredRegion = 'iad1';
export const maxDuration = 60;
import {
  attachAuthCookies,
  clearAuthCookies,
  getBackendBaseUrl,
  isJwtExpired,
  readSessionCookies,
  refreshTokensWithBackend,
  validateCsrfOrigin,
  validateProxyPath,
  type RefreshedTokens,
} from '@/lib/server/bff';

const MAX_BFF_BODY_BYTES = 6 * 1024 * 1024; // 6 MB multipart ceiling around 5 MB max image

const SENSITIVE_CACHE_PREFIXES = new Set([
  'auth',
  'users',
  'nutrition',
  'foods',
  'workouts',
  'exercises',
  'activity',
  'progress',
  'habits',
  'recovery',
  'ai',
  'transformation',
  'meal-plans',
  'reports',
  'notifications',
  'wearables',
  'admin',
]);

function applySensitiveCacheHeaders(headers: Headers, topPrefix: string | undefined) {
  if (topPrefix && SENSITIVE_CACHE_PREFIXES.has(topPrefix)) {
    headers.set('Cache-Control', 'no-store, private');
    headers.set('Pragma', 'no-cache');
  }
}

async function forwardRequest(
  request: NextRequest,
  pathSegments: string[],
  accessToken: string | null,
  bodyBuffer: ArrayBuffer | null,
): Promise<Response> {
  const backendUrl = new URL(`${getBackendBaseUrl()}/api/v1/${pathSegments.join('/')}`);
  request.nextUrl.searchParams.forEach((value, key) => {
    backendUrl.searchParams.append(key, value);
  });

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }
  const idempotencyKey = request.headers.get('x-idempotency-key');
  if (idempotencyKey) {
    headers.set('x-idempotency-key', idempotencyKey);
  }
  if (accessToken) {
    headers.set('authorization', `Bearer ${accessToken}`);
  }

  return fetch(backendUrl.toString(), {
    method: request.method,
    headers,
    body: bodyBuffer && request.method !== 'GET' && request.method !== 'HEAD' ? bodyBuffer : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(50_000),
  });
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const csrfError = validateCsrfOrigin(request);
  if (csrfError) {
    return csrfError;
  }

  const { path } = await context.params;
  const validated = validateProxyPath(path, request.nextUrl.pathname);
  if (!validated.ok) {
    const errRes = NextResponse.json(
      { error: { code: validated.code, message: validated.message } },
      { status: validated.status },
    );
    applySensitiveCacheHeaders(errRes.headers, path?.[0]);
    return errRes;
  }

  const topPrefix = validated.segments[0];
  const { accessToken, refreshToken, user } = await readSessionCookies();

  const declaredLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BFF_BODY_BYTES) {
    const tooLarge = NextResponse.json(
      { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Upload exceeds 6 MB limit' } },
      { status: 413 },
    );
    applySensitiveCacheHeaders(tooLarge.headers, topPrefix);
    return tooLarge;
  }

  const bodyBuffer =
    request.method !== 'GET' && request.method !== 'HEAD'
      ? await request.arrayBuffer()
      : null;

  if (bodyBuffer && bodyBuffer.byteLength > MAX_BFF_BODY_BYTES) {
    const tooLarge = NextResponse.json(
      { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Upload exceeds 6 MB limit' } },
      { status: 413 },
    );
    applySensitiveCacheHeaders(tooLarge.headers, topPrefix);
    return tooLarge;
  }

  try {
    let activeToken = accessToken;
    let rotatedTokens: RefreshedTokens | null = null;

    if ((!activeToken || isJwtExpired(activeToken)) && refreshToken) {
      rotatedTokens = await refreshTokensWithBackend(refreshToken);
      if (rotatedTokens) {
        activeToken = rotatedTokens.accessToken;
      } else {
        const unauthorizedRes = NextResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Session expired. Please sign in again.' } },
          { status: 401 },
        );
        applySensitiveCacheHeaders(unauthorizedRes.headers, topPrefix);
        clearAuthCookies(unauthorizedRes);
        return unauthorizedRes;
      }
    }

    let backendRes = await forwardRequest(request, validated.segments, activeToken, bodyBuffer);

    if (backendRes.status === 401 && refreshToken && !rotatedTokens) {
      rotatedTokens = await refreshTokensWithBackend(refreshToken);
      if (rotatedTokens) {
        backendRes = await forwardRequest(
          request,
          validated.segments,
          rotatedTokens.accessToken,
          bodyBuffer,
        );
      } else {
        const unauthorizedRes = NextResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Session expired. Please sign in again.' } },
          { status: 401 },
        );
        applySensitiveCacheHeaders(unauthorizedRes.headers, topPrefix);
        clearAuthCookies(unauthorizedRes);
        return unauthorizedRes;
      }
    }

    const responseBuffer = await backendRes.arrayBuffer();
    const resHeaders = new Headers();
    const resContentType = backendRes.headers.get('content-type') || 'application/json';
    resHeaders.set('content-type', resContentType);

    for (const passthroughHeader of [
      'x-content-type-options',
      'content-security-policy',
      'cross-origin-resource-policy',
      'content-disposition',
    ]) {
      const value = backendRes.headers.get(passthroughHeader);
      if (value) {
        resHeaders.set(passthroughHeader, value);
      }
    }

    applySensitiveCacheHeaders(resHeaders, topPrefix);

    const nextRes = new NextResponse(
      responseBuffer.byteLength > 0 ? responseBuffer : null,
      {
        status: backendRes.status,
        headers: resHeaders,
      },
    );

    if (rotatedTokens) {
      const nextUser = rotatedTokens.user ?? user ?? undefined;
      attachAuthCookies(nextRes, rotatedTokens, nextUser);
    }

    return nextRes;
  } catch {
    const errRes = NextResponse.json(
      { error: { code: 'BACKEND_UNREACHABLE', message: 'ATHLONIX API backend is unreachable' } },
      { status: 503 },
    );
    applySensitiveCacheHeaders(errRes.headers, topPrefix);
    return errRes;
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
