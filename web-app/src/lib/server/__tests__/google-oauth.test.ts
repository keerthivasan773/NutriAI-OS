import { describe, expect, it } from 'vitest';
import {
  createPkcePair,
  sanitizeRelativeRedirect,
  signOAuthTxCookie,
  verifyOAuthTxCookie,
} from '../google-oauth';

describe('Google OAuth BFF PKCE & state security helpers', () => {
  it('generates distinct state and S256 PKCE code challenge pairs', () => {
    const first = createPkcePair();
    const second = createPkcePair();
    expect(first.state.length).toBeGreaterThanOrEqual(32);
    expect(first.codeVerifier.length).toBeGreaterThanOrEqual(48);
    expect(first.codeChallenge).toBeTruthy();
    expect(first.state).not.toBe(second.state);
  });

  it('signs and verifies valid state/PKCE cookie, rejecting tampering, wrong state, and expiry', () => {
    const now = 1_700_000_000_000;
    const { state, codeVerifier } = createPkcePair();
    const rawCookie = signOAuthTxCookie(
      { state, codeVerifier, returnTo: '/progress' },
      now,
    );

    const verified = verifyOAuthTxCookie(rawCookie, state, now + 1000);
    expect(verified).toEqual({
      state,
      codeVerifier,
      returnTo: '/progress',
      exp: now + 600_000,
    });

    expect(verifyOAuthTxCookie(rawCookie, 'wrong-state', now + 1000)).toBeNull();
    expect(verifyOAuthTxCookie(`${rawCookie}tamper`, state, now + 1000)).toBeNull();
    expect(verifyOAuthTxCookie(rawCookie, state, now + 700_000)).toBeNull();
  });

  it('blocks external and protocol-relative open redirects', () => {
    expect(sanitizeRelativeRedirect('/progress?tab=reports')).toBe('/progress?tab=reports');
    expect(sanitizeRelativeRedirect('https://evil.com/steal')).toBe('/');
    expect(sanitizeRelativeRedirect('//evil.com')).toBe('/');
    expect(sanitizeRelativeRedirect('/\\evil.com')).toBe('/');
    expect(sanitizeRelativeRedirect('javascript:alert(1)')).toBe('/');
  });
});
