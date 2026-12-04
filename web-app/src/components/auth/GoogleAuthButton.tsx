'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { nutriApi } from '@/lib/api/client';
import { ActionButton } from '@/components/ui/primitives';

function GoogleMarkSvg() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({ mode }: { mode: 'login' | 'register' }) {
  const [setupHint, setSetupHint] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ['auth', 'google', 'status'],
    queryFn: () => nutriApi.getGoogleAuthStatus(),
    staleTime: 60_000,
  });

  const configured = statusQuery.data?.configured === true;
  const label = mode === 'login' ? 'Continue with Google' : 'Sign up with Google';

  return (
    <div className="space-y-2">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[var(--border-subtle)]" />
        <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          or
        </span>
        <div className="flex-grow border-t border-[var(--border-subtle)]" />
      </div>

      {configured ? (
        <a
          href="/api/auth/google"
          className="btn-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <GoogleMarkSvg />
          <span>{label}</span>
        </a>
      ) : (
        <ActionButton
          type="button"
          variant="secondary"
          loading={statusQuery.isLoading}
          onClick={() =>
            setSetupHint(
              'Google OAuth is not configured on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to web-app and backend environments to enable live Google Sign-In.',
            )
          }
          className="w-full"
        >
          <GoogleMarkSvg />
          <span>{label}</span>
        </ActionButton>
      )}

      {setupHint && (
        <p
          role="status"
          className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]"
        >
          {setupHint}
        </p>
      )}
    </div>
  );
}
