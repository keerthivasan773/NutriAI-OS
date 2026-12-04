import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthChallengeCookie,
  clearAuthCookies,
  getBackendBaseUrl,
  isJwtExpired,
  readSessionCookies,
  refreshTokensWithBackend,
  validateCsrfOrigin,
} from '@/lib/server/bff';

export async function POST(request: NextRequest) {
  const csrfError = validateCsrfOrigin(request);
  if (csrfError) {
    return csrfError;
  }

  const { accessToken: initialAccessToken, refreshToken } = await readSessionCookies();
  let accessToken = initialAccessToken;
  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    const refreshed = await refreshTokensWithBackend(refreshToken);
    if (refreshed) {
      accessToken = refreshed.accessToken;
    }
  }

  if (accessToken) {
    try {
      await fetch(`${getBackendBaseUrl()}/api/v1/auth/logout-all`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      // Always revoke local cookies even if backend call fails transiently
    }
  }

  const response = NextResponse.json(
    { loggedOutAll: true, authenticated: false },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
    },
  );
  clearAuthCookies(response);
  clearAuthChallengeCookie(response);
  return response;
}
