import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthCookies,
  getBackendBaseUrl,
  readSessionCookies,
  validateCsrfOrigin,
} from '@/lib/server/bff';

export async function POST(request: NextRequest) {
  const csrfError = validateCsrfOrigin(request);
  if (csrfError) {
    return csrfError;
  }

  const { accessToken, refreshToken } = await readSessionCookies();

  if (accessToken && refreshToken) {
    try {
      await fetch(`${getBackendBaseUrl()}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
      });
    } catch {
      // Best-effort backend revocation; always clear local HttpOnly cookies
    }
  }

  const response = NextResponse.json(
    { authenticated: false },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
    },
  );
  clearAuthCookies(response);
  return response;
}
