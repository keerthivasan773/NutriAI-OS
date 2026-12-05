import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nutriApi, resetClientSessionSyncForTests } from '../api/client';
import {
  prepareMealPhotoUpload,
  validateMealPhotoFile,
} from '../image-compression';

describe('nutriApi singleflight session refresh & meal image validation', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetClientSessionSyncForTests();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('coalesces concurrent 401 session refreshes into a single /api/auth/session call', async () => {
    let sessionRefreshCount = 0;
    let firstWave = true;

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/session') {
        sessionRefreshCount += 1;
        await new Promise((r) => setTimeout(r, 10));
        firstWave = false;
        return new Response(
          JSON.stringify({
            authenticated: true,
            user: {
              id: 'user-1',
              email: 'test@example.com',
              name: 'Test User',
              role: 'USER',
              planTier: 'FREE',
            },
            expiresAtMs: Date.now() + 15 * 60 * 1000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (firstWave) {
        return new Response(
          JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          status: 'operational',
          provider: 'GeminiProvider',
          model: 'gemini-3.8-flash',
          isConfigured: true,
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const results = await Promise.all([
      nutriApi.getAiStatus(),
      nutriApi.getAiStatus(),
      nutriApi.getAiStatus(),
      nutriApi.getAiStatus(),
    ]);

    expect(results).toHaveLength(4);
    expect(results[0]?.model).toBe('gemini-3.8-flash');
    expect(sessionRefreshCount).toBe(1);
  });

  it('normalizes image/jpg and .jpg extension fallback while rejecting unsupported files', async () => {
    const jpgAlias = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'lunch.jpg', {
      type: 'image/jpg',
    });
    const noMime = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'dinner.jpeg', {
      type: '',
    });
    const pdfFile = new File([new Uint8Array([1, 2, 3])], 'notes.pdf', {
      type: 'application/pdf',
    });

    expect(validateMealPhotoFile(jpgAlias)).toBeNull();
    expect(validateMealPhotoFile(noMime)).toBeNull();
    expect(validateMealPhotoFile(pdfFile)).toMatch(/Only JPEG, PNG, or WebP/i);

    const prepared = await prepareMealPhotoUpload(jpgAlias);
    expect(prepared.type).toBe('image/jpeg');
  });
});
