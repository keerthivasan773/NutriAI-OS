import { NextRequest, NextResponse } from 'next/server';

export const preferredRegion = 'iad1';
export const maxDuration = 60;
import {
  attachAuthChallengeCookie,
  attachAuthCookies,
  getBackendBaseUrl,
  normalizeSessionUser,
} from '@/lib/server/bff';
import {
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_TX_COOKIE,
  resolvePublicOrigin,
  sanitizeRelativeRedirect,
  verifyOAuthTxCookie,
} from '@/lib/server/google-oauth';

function redirectWithError(origin: string, code: string): NextResponse {
  const res = NextResponse.redirect(
    new URL(`/login?error=${encodeURIComponent(code)}`, origin),
    302,
  );
  res.cookies.set(GOOGLE_OAUTH_TX_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/google',
    maxAge: 0,
  });
  res.headers.set('Cache-Control', 'no-store, private');
  res.headers.set('Pragma', 'no-cache');
  return res;
}

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const { configured, clientId, clientSecret } = getGoogleOAuthConfig();

  if (!configured) {
    return redirectWithError(origin, 'google_not_configured');
  }

  const oauthError = request.nextUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithError(
      origin,
      oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed',
    );
  }

  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  const rawTxCookie = request.cookies.get(GOOGLE_OAUTH_TX_COOKIE)?.value;

  const verifiedTx = verifyOAuthTxCookie(rawTxCookie, state);
  if (!verifiedTx || !code) {
    return redirectWithError(origin, 'oauth_state_mismatch');
  }

  const redirectUri = `${origin}/api/auth/google/callback`;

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
      signal: AbortSignal.timeout(20_000),
    });

    const tokenPayload = (await tokenRes.json().catch(() => ({}))) as {
      id_token?: string;
    };
    if (!tokenRes.ok || !tokenPayload.id_token) {
      return redirectWithError(origin, 'oauth_failed');
    }

    const backendRes = await fetch(`${getBackendBaseUrl()}/api/v1/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: tokenPayload.id_token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    });

    const backendData = await backendRes.json().catch(() => ({}));
    if (!backendRes.ok) {
      return redirectWithError(
        origin,
        backendRes.status === 401 ? 'account_unavailable' : 'oauth_failed',
      );
    }

    const authData = backendData?.data;

    if (authData?.verificationRequired && typeof authData?.challengeId === 'string') {
      const verifyUrl = new URL('/verify-auth', origin);
      if (
        process.env.NODE_ENV !== 'production' &&
        typeof authData.devPreviewCode === 'string'
      ) {
        verifyUrl.searchParams.set('preview', authData.devPreviewCode);
      }
      const response = NextResponse.redirect(verifyUrl, 302);
      attachAuthChallengeCookie(response, {
        challengeId: authData.challengeId,
        purpose: authData.purpose ?? 'GOOGLE_SIGNIN',
        maskedEmail: authData.maskedEmail ?? 'your Google email',
        isNewUser: Boolean(authData.isNewUser),
        expiresAt: String(
          authData.expiresAt || new Date(Date.now() + 600_000).toISOString(),
        ),
        returnTo: sanitizeRelativeRedirect(verifiedTx.returnTo),
      });
      response.cookies.set(GOOGLE_OAUTH_TX_COOKIE, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/api/auth/google',
        maxAge: 0,
      });
      response.headers.set('Cache-Control', 'no-store, private');
      response.headers.set('Pragma', 'no-cache');
      return response;
    }

    const sessionUser = normalizeSessionUser(authData?.user);
    if (!authData?.accessToken || !authData?.refreshToken || !sessionUser) {
      return redirectWithError(origin, 'oauth_failed');
    }

    const destination =
      authData.isNewUser || !sessionUser.onboardingCompletedAt
        ? '/onboarding'
        : sanitizeRelativeRedirect(verifiedTx.returnTo);

    const response = NextResponse.redirect(new URL(destination, origin), 302);
    attachAuthCookies(
      response,
      { accessToken: authData.accessToken, refreshToken: authData.refreshToken },
      sessionUser,
    );
    response.cookies.set(GOOGLE_OAUTH_TX_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/auth/google',
      maxAge: 0,
    });
    response.headers.set('Cache-Control', 'no-store, private');
    response.headers.set('Pragma', 'no-cache');
    return response;
  } catch {
    return redirectWithError(origin, 'oauth_failed');
  }
}
