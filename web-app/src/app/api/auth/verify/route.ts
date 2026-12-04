import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  attachAuthCookies,
  AUTH_CHALLENGE_COOKIE,
  clearAuthChallengeCookie,
  getBackendBaseUrl,
  normalizeSessionUser,
  validateCsrfOrigin,
  verifyAuthChallengeCookie,
} from '@/lib/server/bff';
import { sanitizeRelativeRedirect } from '@/lib/server/google-oauth';

const verifySchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  })
  .strict();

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
          message: 'Your verification session expired. Please sign in again.',
        },
      },
      { status: 401 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON' } },
      { status: 400 },
    );
  }

  const parsed = verifySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Enter a valid 6-digit code',
        },
      },
      { status: 400 },
    );
  }

  try {
    const backendRes = await fetch(
      `${getBackendBaseUrl()}/api/v1/auth/verify-challenge`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(request.headers.get('user-agent')
            ? { 'user-agent': request.headers.get('user-agent')! }
            : {}),
        },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          code: parsed.data.code,
        }),
        cache: 'no-store',
      },
    );

    const data = await backendRes.json().catch(() => ({}));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const authData = data?.data;
    const user = normalizeSessionUser(authData?.user);
    if (!authData?.accessToken || !authData?.refreshToken || !user) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_AUTH_RESPONSE',
            message: 'Invalid verification response from API',
          },
        },
        { status: 502 },
      );
    }

    const redirectTo =
      authData.isNewUser || !user.onboardingCompletedAt
        ? '/onboarding'
        : sanitizeRelativeRedirect(challenge.returnTo);

    const response = NextResponse.json(
      {
        authenticated: true,
        user,
        isNewUser: Boolean(authData.isNewUser),
        redirectTo,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
      },
    );
    clearAuthChallengeCookie(response);
    attachAuthCookies(
      response,
      {
        accessToken: authData.accessToken,
        refreshToken: authData.refreshToken,
      },
      user,
    );
    return response;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'BACKEND_UNREACHABLE',
          message: 'Unable to reach authentication server',
        },
      },
      { status: 503 },
    );
  }
}
