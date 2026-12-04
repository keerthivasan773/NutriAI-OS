'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, ArrowLeft } from 'lucide-react';
import { z } from 'zod';
import { nutriApi, ApiError } from '@/lib/api/client';
import { useSession } from '@/hooks/use-session';
import { ActionButton, SpecularCard } from '@/components/ui/primitives';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name (at least 2 characters)'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export default function RegisterPage() {
  const router = useRouter();
  const { invalidateSession } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = registerSchema.safeParse({
      name,
      email: email.trim(),
      password,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input');
      return;
    }

    setSubmitting(true);
    try {
      const res = await nutriApi.register(parsed.data);
      if (res.verificationRequired) {
        const previewQuery = res.devPreviewCode
          ? `?preview=${encodeURIComponent(res.devPreviewCode)}`
          : '';
        router.push(`/verify-auth${previewQuery}`);
        return;
      }
      await invalidateSession();
      router.push('/');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to create account right now. Verify backend connectivity.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <Link
        href="/"
        className="mb-6 inline-flex min-h-[44px] items-center gap-2 self-start text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to NutriAI OS
      </Link>

      <SpecularCard className="motion-enter space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Create NutriAI Account</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Free core tracking with AI coaching upgrade path
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="name" className="block text-xs font-medium text-[var(--text-secondary)]">
              Full Name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-medium text-[var(--text-secondary)]">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-[var(--text-secondary)]">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-[var(--status-danger)]/35 bg-[var(--status-danger)]/10 px-3 py-2 text-xs text-[var(--status-danger)]">
              {error}
            </p>
          )}

          <ActionButton type="submit" loading={submitting} className="w-full">
            Create Account
          </ActionButton>
        </form>

        <GoogleAuthButton mode="register" />

        <p className="text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Sign in
          </Link>
        </p>
      </SpecularCard>
    </div>
  );
}
