import { NextRequest, NextResponse } from 'next/server';

export const preferredRegion = 'iad1';
export const maxDuration = 60;
import {
  attachAuthCookies,
  getBackendBaseUrl,
  isJwtExpired,
  readSessionCookies,
  refreshTokensWithBackend,
  type RefreshedTokens,
} from '@/lib/server/bff';
import {
  getGoogleOAuthConfig,
  GOOGLE_FIT_TX_COOKIE,
  resolvePublicOrigin,
  sanitizeRelativeRedirect,
  verifyOAuthTxCookie,
} from '@/lib/server/google-oauth';

function redirectWithFitStatus(
  origin: string,
  targetPath: string,
  paramKey: 'fitConnected' | 'fitError',
  paramVal: string,
  refreshed?: RefreshedTokens | null,
): NextResponse {
  const safePath = sanitizeRelativeRedirect(targetPath || '/progress');
  const sep = safePath.includes('?') ? '&' : '?';
  const res = NextResponse.redirect(
    new URL(`${safePath}${sep}${paramKey}=${encodeURIComponent(paramVal)}`, origin),
    302,
  );
  res.cookies.set(GOOGLE_FIT_TX_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/google-fit',
    maxAge: 0,
  });
  if (refreshed) {
    attachAuthCookies(
      res,
      {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
      },
      refreshed.user ?? undefined,
    );
  }
  res.headers.set('Cache-Control', 'no-store, private');
  res.headers.set('Pragma', 'no-cache');
  return res;
}

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const { configured, clientId, clientSecret } = getGoogleOAuthConfig();

  if (!configured) {
    return redirectWithFitStatus(
      origin,
      '/progress',
      'fitError',
      'google_fit_not_configured',
    );
  }

  const oauthError = request.nextUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithFitStatus(
      origin,
      '/progress',
      'fitError',
      oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed',
    );
  }

  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  const rawTxCookie = request.cookies.get(GOOGLE_FIT_TX_COOKIE)?.value;
  const verifiedTx = verifyOAuthTxCookie(rawTxCookie, state);

  if (!verifiedTx || !code || !verifiedTx.userId) {
    return redirectWithFitStatus(
      origin,
      '/progress',
      'fitError',
      'oauth_state_mismatch',
    );
  }

  const { accessToken: initialAccessToken, refreshToken, user: initialUser } =
    await readSessionCookies();
  let accessToken = initialAccessToken;
  let user = initialUser;
  let refreshedTokens: RefreshedTokens | null = null;
  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    refreshedTokens = await refreshTokensWithBackend(refreshToken);
    if (refreshedTokens) {
      accessToken = refreshedTokens.accessToken;
      user = refreshedTokens.user ?? user;
    }
  }

  if (!accessToken || !user?.id || user.id !== verifiedTx.userId) {
    return redirectWithFitStatus(
      origin,
      verifiedTx.returnTo,
      'fitError',
      'session_mismatch',
      refreshedTokens,
    );
  }

  const redirectUri = `${origin}/api/auth/google-fit/callback`;

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: verifiedTx.codeVerifier,
      }).toString(),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });

    const tokenPayload = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!tokenRes.ok || !tokenPayload.access_token) {
      return redirectWithFitStatus(
        origin,
        verifiedTx.returnTo,
        'fitError',
        'oauth_failed',
        refreshedTokens,
      );
    }

    const connectRes = await fetch(
      `${getBackendBaseUrl()}/api/v1/wearables/google-fit/connect`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          accessToken: tokenPayload.access_token,
          ...(tokenPayload.refresh_token
            ? { refreshToken: tokenPayload.refresh_token }
            : {}),
          ...(typeof tokenPayload.expires_in === 'number'
            ? { expiresIn: Math.max(60, Math.min(86400, Math.round(tokenPayload.expires_in))) }
            : {}),
          deviceLabel: 'Google Fit',
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!connectRes.ok) {
      return redirectWithFitStatus(
        origin,
        verifiedTx.returnTo,
        'fitError',
        'connect_failed',
        refreshedTokens,
      );
    }

    return redirectWithFitStatus(
      origin,
      verifiedTx.returnTo,
      'fitConnected',
      '1',
      refreshedTokens,
    );
  } catch {
    return redirectWithFitStatus(
      origin,
      verifiedTx.returnTo,
      'fitError',
      'oauth_failed',
      refreshedTokens,
    );
  }
}
