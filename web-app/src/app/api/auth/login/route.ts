import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  attachAuthChallengeCookie,
  attachAuthCookies,
  getBackendBaseUrl,
  normalizeSessionUser,
  validateCsrfOrigin,
} from '@/lib/server/bff';

const loginBodySchema = z
  .object({
    email: z.string().trim().email('Valid email is required').max(254),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  })
  .strict();

export async function POST(request: NextRequest) {
  const csrfError = validateCsrfOrigin(request);
  if (csrfError) {
    return csrfError;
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

  const parsed = loginBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid login credentials',
        },
      },
      { status: 400 },
    );
  }

  try {
    const backendRes = await fetch(`${getBackendBaseUrl()}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(request.headers.get('user-agent')
          ? { 'user-agent': request.headers.get('user-agent')! }
          : {}),
      },
      body: JSON.stringify(parsed.data),
      cache: 'no-store',
    });

    const data = await backendRes.json().catch(() => ({}));
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const payload = data?.data;

    if (payload?.verificationRequired && typeof payload?.challengeId === 'string') {
      const safeDevCode =
        process.env.NODE_ENV !== 'production' && typeof payload.devPreviewCode === 'string'
          ? payload.devPreviewCode
          : undefined;

      const response = NextResponse.json(
        {
          authenticated: false,
          verificationRequired: true,
          purpose: payload.purpose ?? 'EMAIL_LOGIN',
          maskedEmail: payload.maskedEmail ?? parsed.data.email,
          expiresAt: payload.expiresAt,
          resendCooldownSeconds: payload.resendCooldownSeconds ?? 60,
          isNewUser: Boolean(payload.isNewUser),
          deliveryChannel: payload.deliveryChannel ?? 'EMAIL',
          ...(safeDevCode ? { devPreviewCode: safeDevCode } : {}),
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
        },
      );

      attachAuthChallengeCookie(response, {
        challengeId: payload.challengeId,
        purpose: payload.purpose ?? 'EMAIL_LOGIN',
        maskedEmail: payload.maskedEmail ?? parsed.data.email,
        isNewUser: Boolean(payload.isNewUser),
        expiresAt: String(payload.expiresAt || new Date(Date.now() + 600_000).toISOString()),
        returnTo: '/',
      });

      return response;
    }

    const user = normalizeSessionUser(payload?.user);
    if (!payload?.accessToken || !payload?.refreshToken || !user) {
      return NextResponse.json(
        { error: { code: 'INVALID_AUTH_RESPONSE', message: 'Invalid login payload from API' } },
        { status: 502 },
      );
    }

    const response = NextResponse.json(
      { authenticated: true, verificationRequired: false, user },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache' },
      },
    );
    attachAuthCookies(
      response,
      { accessToken: payload.accessToken, refreshToken: payload.refreshToken },
      user,
    );
    return response;
  } catch {
    return NextResponse.json(
      { error: { code: 'BACKEND_UNREACHABLE', message: 'Unable to reach authentication server' } },
      { status: 503 },
    );
  }
}
