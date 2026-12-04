import { NextRequest, NextResponse } from 'next/server';
import {
  isJwtExpired,
  readSessionCookies,
  refreshTokensWithBackend,
} from '@/lib/server/bff';
import {
  createPkcePair,
  getGoogleOAuthConfig,
  GOOGLE_FIT_TX_COOKIE,
  resolvePublicOrigin,
  sanitizeRelativeRedirect,
  signOAuthTxCookie,
} from '@/lib/server/google-oauth';

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const rawNext = request.nextUrl.searchParams.get('next');
  const returnTo = rawNext ? sanitizeRelativeRedirect(rawNext) : '/progress';

  const { accessToken: initialAccessToken, refreshToken, user: initialUser } =
    await readSessionCookies();
  let accessToken = initialAccessToken;
  let user = initialUser;
  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    const refreshed = await refreshTokensWithBackend(refreshToken);
    if (refreshed) {
      accessToken = refreshed.accessToken;
      user = refreshed.user ?? user;
    }
  }

  if (!accessToken || !user?.id) {
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(returnTo)}`, origin),
      302,
    );
  }

  const { configured, clientId } = getGoogleOAuthConfig();
  if (!configured) {
    const sep = returnTo.includes('?') ? '&' : '?';
    return NextResponse.redirect(
      new URL(`${returnTo}${sep}fitError=google_fit_not_configured`, origin),
      302,
    );
  }

  const { state, codeVerifier, codeChallenge } = createPkcePair();
  const signedTx = signOAuthTxCookie({
    state,
    codeVerifier,
    returnTo,
    userId: user.id,
  });
  const redirectUri = `${origin}/api/auth/google-fit/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/fitness.activity.read',
  );
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  const response = NextResponse.redirect(authUrl.toString(), 302);
  response.headers.set('Cache-Control', 'no-store, private');
  response.headers.set('Pragma', 'no-cache');
  response.cookies.set(GOOGLE_FIT_TX_COOKIE, signedTx, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/google-fit',
    maxAge: 600,
  });
  return response;
}
