import { NextRequest, NextResponse } from 'next/server';
import {
  attachAuthChallengeCookie,
  AUTH_CHALLENGE_COOKIE,
  getBackendBaseUrl,
  validateCsrfOrigin,
  verifyAuthChallengeCookie,
} from '@/lib/server/bff';

export async function POST(request: NextRequest) {
  const csrfError = validateCsrfOrigin(request);
  if (csrfError) {
    return csrfError;
  }

  const rawChallenge = request.cookies.get(AUTH_CHALLENGE_COOKIE)?.value;
  const challenge = verifyAuthChallengeCookie(rawChallenge);
  if (!challenge) {
    return NextResponse.json(
      {
        error: {
          code: 'CHALLENGE_MISSING',
          message: 'Verification session expired. Please sign in again.',
        },
      },
      { status: 401 },
    );
  }

  try {
    const backendRes = await fetch(
      `${getBackendBaseUrl()}/api/v1/auth/resend-challenge`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId: challenge.challengeId }),
        cache: 'no-store',
      },
    );

    const data = await backendRes.json().catch(() => ({}));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const payload = data?.data;
    const safeDevCode =
      process.env.NODE_ENV !== 'production' && typeof payload?.devPreviewCode === 'string'
        ? payload.devPreviewCode
        : undefined;

    const nextExpiresAt = String(
      payload?.expiresAt || new Date(Date.now() + 600_000).toISOString(),
    );

    const response = NextResponse.json(
      {
        sent: true,
        expiresAt: nextExpiresAt,
        resendCooldownSeconds: payload?.resendCooldownSeconds ?? 60,
        deliveryChannel: payload?.deliveryChannel ?? 'EMAIL',
        ...(safeDevCode ? { devPreviewCode: safeDevCode } : {}),
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
      },
    );

    attachAuthChallengeCookie(response, {
      challengeId: challenge.challengeId,
      purpose: challenge.purpose,
      maskedEmail: challenge.maskedEmail,
      isNewUser: challenge.isNewUser,
      expiresAt: nextExpiresAt,
      returnTo: challenge.returnTo,
    });

    return response;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'BACKEND_UNREACHABLE',
          message: 'Unable to resend verification code right now',
        },
      },
      { status: 503 },
    );
  }
}
