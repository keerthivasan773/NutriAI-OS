import { NextRequest, NextResponse } from 'next/server';
import {
  createPkcePair,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_TX_COOKIE,
  resolvePublicOrigin,
  sanitizeRelativeRedirect,
  signOAuthTxCookie,
} from '@/lib/server/google-oauth';

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const { configured, clientId } = getGoogleOAuthConfig();
  const returnTo = sanitizeRelativeRedirect(
    request.nextUrl.searchParams.get('next'),
  );

  if (!configured) {
    const res = NextResponse.redirect(
      new URL('/login?error=google_not_configured', origin),
      302,
    );
    res.headers.set('Cache-Control', 'no-store, private');
    res.headers.set('Pragma', 'no-cache');
    return res;
  }

  const { state, codeVerifier, codeChallenge } = createPkcePair();
  const signedTx = signOAuthTxCookie({ state, codeVerifier, returnTo });
  const redirectUri = `${origin}/api/auth/google/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  const response = NextResponse.redirect(authUrl.toString(), 302);
  response.headers.set('Cache-Control', 'no-store, private');
  response.headers.set('Pragma', 'no-cache');
  response.cookies.set(GOOGLE_OAUTH_TX_COOKIE, signedTx, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/google',
    maxAge: 600,
  });
  return response;
}
