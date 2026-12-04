import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_CHALLENGE_COOKIE,
  verifyAuthChallengeCookie,
} from '@/lib/server/bff';

export async function GET(request: NextRequest) {
  const raw = request.cookies.get(AUTH_CHALLENGE_COOKIE)?.value;
  const challenge = verifyAuthChallengeCookie(raw);

  if (!challenge) {
    return NextResponse.json(
      { active: false },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
      },
    );
  }

  return NextResponse.json(
    {
      active: true,
      purpose: challenge.purpose,
      maskedEmail: challenge.maskedEmail,
      isNewUser: challenge.isNewUser,
      expiresAt: challenge.expiresAt,
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
    },
  );
}
