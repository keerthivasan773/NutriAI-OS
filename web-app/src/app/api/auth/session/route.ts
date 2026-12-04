import { NextResponse } from 'next/server';
import {
  attachAuthCookies,
  clearAuthCookies,
  isJwtExpired,
  readSessionCookies,
  refreshTokensWithBackend,
} from '@/lib/server/bff';

export async function GET() {
  const { accessToken, refreshToken, user } = await readSessionCookies();

  if (accessToken && user && !isJwtExpired(accessToken)) {
    return NextResponse.json(
      { authenticated: true, user },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private' },
      },
    );
  }

  if (refreshToken && user) {
    const refreshed = await refreshTokensWithBackend(refreshToken);
    if (refreshed) {
      const resolvedUser = refreshed.user ?? user;
      const response = NextResponse.json(
        { authenticated: true, user: resolvedUser },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, private' },
        },
      );
      attachAuthCookies(response, refreshed, resolvedUser);
      return response;
    }

    const response = NextResponse.json(
      { authenticated: false, user: null },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private' },
      },
    );
    clearAuthCookies(response);
    return response;
  }

  const response = NextResponse.json(
    { authenticated: false, user: null },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, private' },
    },
  );
  if (accessToken || refreshToken || user) {
    clearAuthCookies(response);
  }
  return response;
}
