import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}));

import {
  attachAuthCookies,
  isJwtExpired,
  normalizeSessionUser,
  refreshTokensWithBackend,
  USER_PROFILE_COOKIE,
  validateCsrfOrigin,
  validateProxyPath,
} from '@/lib/server/bff';

function makeJwtWithExp(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url',
  );
  const payload = Buffer.from(JSON.stringify({ sub: 'user-1', exp: expSeconds })).toString(
    'base64url',
  );
  return `${header}.${payload}.signature`;
}

describe('BFF security helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects expired vs valid JWT exp claims', () => {
    const futureJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) + 300);
    const expiredJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) - 60);

    expect(isJwtExpired(futureJwt)).toBe(false);
    expect(isJwtExpired(expiredJwt)).toBe(true);
    expect(isJwtExpired('malformed.token')).toBe(true);
  });

  it('allows Phase 2 foods routes while blocking traversal and non-allowlisted prefixes', () => {
    expect(
      validateProxyPath(['users', 'me', 'profile'], '/api/v1/users/me/profile'),
    ).toEqual({
      ok: true,
      segments: ['users', 'me', 'profile'],
    });

    expect(
      validateProxyPath(['foods', 'search'], '/api/v1/foods/search'),
    ).toEqual({
      ok: true,
      segments: ['foods', 'search'],
    });

    expect(
      validateProxyPath(['exercises', 'catalog'], '/api/v1/exercises/catalog'),
    ).toEqual({
      ok: true,
      segments: ['exercises', 'catalog'],
    });

    for (const prefix of ['activity', 'progress', 'habits', 'recovery', 'transformation', 'meal-plans', 'reports', 'notifications', 'wearables', 'admin']) {
      expect(
        validateProxyPath([prefix, 'daily'], `/api/v1/${prefix}/daily`),
      ).toEqual({
        ok: true,
        segments: [prefix, 'daily'],
      });
    }

    expect(
      validateProxyPath(
        ['foods', '11111111-1111-4111-8111-111111111111', 'substitutes'],
        '/api/v1/foods/11111111-1111-4111-8111-111111111111/substitutes',
      ),
    ).toEqual({
      ok: true,
      segments: ['foods', '11111111-1111-4111-8111-111111111111', 'substitutes'],
    });

    expect(
      validateProxyPath(['foods', '..', 'admin'], '/api/v1/foods/../admin').ok,
    ).toBe(false);

    expect(
      validateProxyPath(['users', '%2e%2e'], '/api/v1/users/%2e%2e').ok,
    ).toBe(false);

    const forbidden = validateProxyPath(['internal-debug', 'env'], '/api/v1/internal-debug/env');
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) {
      expect(forbidden.status).toBe(403);
    }
  });

  it('validates Origin/Host on mutating requests and allows GET', () => {
    const getReq = new NextRequest('http://localhost:3001/api/v1/users/me/profile', {
      method: 'GET',
      headers: { origin: 'https://evil.example' },
    });
    expect(validateCsrfOrigin(getReq)).toBeNull();

    const validPost = new NextRequest('http://localhost:3001/api/v1/users/me/profile', {
      method: 'PUT',
      headers: {
        host: 'localhost:3001',
        origin: 'http://localhost:3001',
      },
    });
    expect(validateCsrfOrigin(validPost)).toBeNull();

    const evilPost = new NextRequest('http://localhost:3001/api/v1/users/me/profile', {
      method: 'POST',
      headers: {
        host: 'localhost:3001',
        origin: 'https://evil.example',
      },
    });
    expect(validateCsrfOrigin(evilPost)?.status).toBe(403);

    const nullOriginPost = new NextRequest(
      'http://localhost:3001/api/v1/users/me/profile',
      {
        method: 'DELETE',
        headers: {
          host: 'localhost:3001',
          origin: 'null',
        },
      },
    );
    expect(validateCsrfOrigin(nullOriginPost)?.status).toBe(403);
  });

  it('deduplicates concurrent refresh calls via single-flight lock', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            accessToken: 'next-access-token',
            refreshToken: 'next-refresh-token',
            user: {
              id: 'u1',
              email: 'a@example.com',
              name: 'Alex',
              role: 'USER',
              planTier: 'FREE',
              onboardingCompletedAt: null,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const [res1, res2, res3] = await Promise.all([
      refreshTokensWithBackend('shared-refresh-token'),
      refreshTokensWithBackend('shared-refresh-token'),
      refreshTokensWithBackend('shared-refresh-token'),
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(res1?.accessToken).toBe('next-access-token');
    expect(res2?.refreshToken).toBe('next-refresh-token');
    expect(res3?.user?.id).toBe('u1');
  });

  it('preserves authProvider and hasPassword in HttpOnly user cookie round-trip', () => {
    const res = NextResponse.json({ ok: true });
    attachAuthCookies(
      res,
      { accessToken: 'a', refreshToken: 'r' },
      {
        id: 'u-google',
        email: 'g@example.com',
        name: 'Google User',
        role: 'USER',
        planTier: 'FREE',
        authProvider: 'GOOGLE',
        hasPassword: false,
        onboardingCompletedAt: null,
      },
    );

    const rawCookie = res.cookies.get(USER_PROFILE_COOKIE)?.value;
    expect(rawCookie).toBeTruthy();
    const restored = normalizeSessionUser(JSON.parse(rawCookie!));
    expect(restored?.authProvider).toBe('GOOGLE');
    expect(restored?.hasPassword).toBe(false);
  });
});
