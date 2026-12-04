'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { ApiError, nutriApi } from '@/lib/api/client';
import type { VerificationPurpose } from '@/lib/contracts/api';
import { useSession } from '@/hooks/use-session';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';

const PURPOSE_LABELS: Record<
  VerificationPurpose,
  { title: string; badge: string }
> = {
  EMAIL_REGISTER: {
    title: 'Verify Your New Account',
    badge: 'Email Registration OTP',
  },
  EMAIL_LOGIN: {
    title: 'Confirm Sign-In Code',
    badge: 'Email Sign-In Verification',
  },
  GOOGLE_SIGNUP: {
    title: 'Verify Google Account Registration',
    badge: 'Google Sign-Up Verification',
  },
  GOOGLE_SIGNIN: {
    title: 'Confirm Google Sign-In',
    badge: 'Google Sign-In Verification',
  },
};

const emptySubscribe = () => () => {};

function useSandboxPreviewParam(): string | null {
  return useSyncExternalStore(
    emptySubscribe,
    () => new URLSearchParams(window.location.search).get('preview'),
    () => null,
  );
}

export default function VerifyAuthPage() {
  const router = useRouter();
  const { invalidateSession } = useSession();
  const initialPreview = useSandboxPreviewParam();

  const [loadingChallenge, setLoadingChallenge] = useState(true);
  const [challengeActive, setChallengeActive] = useState(false);
  const [purpose, setPurpose] = useState<VerificationPurpose>('EMAIL_LOGIN');
  const [maskedEmail, setMaskedEmail] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [sandboxCode, setSandboxCode] = useState<string | null>(initialPreview);

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const effectiveSandboxCode = sandboxCode ?? initialPreview;

  useEffect(() => {
    let active = true;
    async function loadChallenge() {
      try {
        const info = await nutriApi.getActiveAuthChallenge();
        if (!active) return;
        if (info.active && info.purpose && info.maskedEmail && info.expiresAt) {
          setChallengeActive(true);
          setPurpose(info.purpose);
          setMaskedEmail(info.maskedEmail);
          setExpiresAt(info.expiresAt);
          const rem = Math.max(
            0,
            Math.floor((Date.parse(info.expiresAt) - Date.now()) / 1000),
          );
          setSecondsLeft(rem);
        } else {
          setChallengeActive(false);
        }
      } catch {
        if (active) setChallengeActive(false);
      } finally {
        if (active) setLoadingChallenge(false);
      }
    }
    void loadChallenge();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!expiresAt) return;
    const id = window.setInterval(() => {
      const rem = Math.max(
        0,
        Math.floor((Date.parse(expiresAt) - Date.now()) / 1000),
      );
      setSecondsLeft(rem);
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const cleaned = code.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await nutriApi.verifyAuthChallenge(cleaned);
      await invalidateSession();
      router.replace(res.redirectTo || '/');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to verify code. Double-check the 6 digits or request a new code.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError(null);
    setStatusMessage(null);
    setResending(true);
    try {
      const res = await nutriApi.resendAuthChallenge();
      setExpiresAt(res.expiresAt);
      setSecondsLeft(
        Math.max(0, Math.floor((Date.parse(res.expiresAt) - Date.now()) / 1000)),
      );
      setResendCooldown(res.resendCooldownSeconds ?? 60);
      if (res.devPreviewCode) {
        setSandboxCode(res.devPreviewCode);
      }
      setStatusMessage('A fresh 6-digit verification code has been dispatched.');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Please wait before requesting another verification code.',
      );
    } finally {
      setResending(false);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const label = PURPOSE_LABELS[purpose];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <Link
        href="/login"
        className="mb-6 inline-flex min-h-[44px] items-center gap-2 self-start text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Sign In
      </Link>

      {loadingChallenge ? (
        <CardSkeleton lines={5} />
      ) : !challengeActive ? (
        <SpecularCard className="motion-enter space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--status-warning)]/15 text-[var(--status-warning)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Verification Session Expired</h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Start email or Google sign-in again to receive a fresh 6-digit code.
              </p>
            </div>
          </div>
          <Link href="/login" className="block">
            <ActionButton className="w-full">Return to Sign In</ActionButton>
          </Link>
        </SpecularCard>
      ) : (
        <SpecularCard className="motion-enter space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                <MailCheck className="h-5 w-5" />
              </div>
              <StatusBadge tone="info">{label.badge}</StatusBadge>
            </div>
            <h1 className="text-xl font-bold tracking-tight">{label.title}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Enter the 6-digit verification code sent to{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {maskedEmail}
              </span>
              . Code expires in{' '}
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                {mm}:{ss}
              </span>
              .
            </p>
          </div>

          {effectiveSandboxCode && (
            <div className="rounded-xl border border-[var(--status-info)]/40 bg-[var(--status-info)]/10 px-3 py-2 text-xs text-[var(--text-primary)]">
              Local non-production mail sandbox active — verification code:{' '}
              <span className="tabular-nums font-bold tracking-widest">
                {effectiveSandboxCode}
              </span>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="otp-code-input"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                6-Digit Verification Code
              </label>
              <input
                id="otp-code-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="tabular-nums min-h-[48px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-center text-2xl font-bold tracking-[0.4em] text-[var(--text-primary)] placeholder:tracking-[0.2em] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            {error && <ErrorBanner message={error} />}

            {statusMessage && (
              <p
                role="status"
                className="rounded-xl border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-3 py-2 text-xs text-[var(--status-success)]"
              >
                {statusMessage}
              </p>
            )}

            <ActionButton
              type="submit"
              loading={submitting}
              disabled={secondsLeft === 0 || code.length !== 6}
              className="w-full"
            >
              Verify &amp; Continue
            </ActionButton>
          </form>

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
            <span className="text-[var(--text-secondary)]">Didn&apos;t receive a code?</span>
            <button
              type="button"
              disabled={resending || resendCooldown > 0}
              onClick={handleResend}
              className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--accent-primary)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
            </button>
          </div>
        </SpecularCard>
      )}
    </div>
  );
}
