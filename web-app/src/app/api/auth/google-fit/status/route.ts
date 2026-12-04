import { NextResponse } from 'next/server';
import {
  attachAuthCookies,
  getBackendBaseUrl,
  isJwtExpired,
  readSessionCookies,
  refreshTokensWithBackend,
  type RefreshedTokens,
} from '@/lib/server/bff';
import { getGoogleOAuthConfig } from '@/lib/server/google-oauth';

export async function GET() {
  const { configured } = getGoogleOAuthConfig();

  const { accessToken: initialAccessToken, refreshToken } = await readSessionCookies();
  let accessToken = initialAccessToken;
  let refreshedTokens: RefreshedTokens | null = null;
  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    refreshedTokens = await refreshTokensWithBackend(refreshToken);
    if (refreshedTokens) {
      accessToken = refreshedTokens.accessToken;
    }
  }

  let backendStatus: Record<string, unknown> = {
    connected: false,
    status: 'DISCONNECTED',
    deviceLabel: null,
    scopes: ['STEPS'],
    lastSyncedAt: null,
    lastSyncStatus: null,
  };

  if (accessToken) {
    try {
      const res = await fetch(
        `${getBackendBaseUrl()}/api/v1/wearables/google-fit/status`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        },
      );
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as Record<
          string,
          unknown
        > | null;
        if (json) {
          backendStatus = json;
        }
      }
    } catch {
      // Keep honest disconnected default when backend unreachable
    }
  }

  const response = NextResponse.json(
    {
      ...backendStatus,
      oauthConfigured: configured,
      configured,
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
    },
  );

  if (refreshedTokens) {
    attachAuthCookies(
      response,
      {
        accessToken: refreshedTokens.accessToken,
        refreshToken: refreshedTokens.refreshToken,
      },
      refreshedTokens.user ?? undefined,
    );
  }

  return response;
}
