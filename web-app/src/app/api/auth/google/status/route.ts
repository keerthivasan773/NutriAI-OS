import { NextRequest, NextResponse } from 'next/server';
import { getGoogleOAuthConfig } from '@/lib/server/google-oauth';

export async function GET(request: NextRequest) {
  // Opt into per-request dynamic evaluation under Next.js 16 cacheComponents.
  void request.headers.get('accept');
  const { configured } = getGoogleOAuthConfig();
  return NextResponse.json(
    {
      configured,
      provider: 'google' as const,
      message: configured
        ? 'Google OAuth sign-in is enabled.'
        : 'Google OAuth credentials are not configured yet on this server.',
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, private',
        Pragma: 'no-cache',
      },
    },
  );
}
