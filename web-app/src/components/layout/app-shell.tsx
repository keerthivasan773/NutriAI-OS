'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Dumbbell,
  Home,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Utensils,
  Download,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/stores/app-store';
import { usePwaInstall } from '@/components/providers';
import { useSession } from '@/hooks/use-session';
import { nutriApi } from '@/lib/api/client';
import { PageTransition } from '@/components/ui/motion-primitives';
import { SleepAlarmManager } from '@/components/notifications/SleepAlarmManager';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/nutrition', label: 'Nutrition', icon: Utensils },
  { href: '/workout', label: 'Workout', icon: Dumbbell },
  { href: '/progress', label: 'Progress', icon: TrendingUp },
  { href: '/coach', label: 'AI Coach', icon: Sparkles },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const { canInstall, promptInstall } = usePwaInstall();
  const { authenticated, user } = useSession();

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (authenticated) {
      void nutriApi
        .updateUserProfile({
          themePreference: nextTheme === 'light' ? 'LIGHT' : 'DARK',
        })
        .catch(() => {});
    }
  };

  const isAuthScreen =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/verify-auth';

  if (isAuthScreen) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Rail */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-[var(--border-subtle)] md:bg-[var(--bg-surface)] md:px-4 md:py-6">
        <Link href="/" className="flex items-center gap-2.5 px-2 pb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">NutriAI OS</p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Body Transformation OS
            </p>
          </div>
        </Link>

        <nav aria-label="Primary desktop navigation" className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
          {authenticated && user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className={cn(
                'flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                pathname.startsWith('/admin')
                  ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Console</span>
            </Link>
          )}
          <Link
            href="/settings"
            className={cn(
              'flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
              pathname.startsWith('/settings')
                ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
            )}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>{authenticated && user ? user.name : 'Settings & Account'}</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-nav sticky top-0 z-30 border-b px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2 md:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                <Activity className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold tracking-tight">NutriAI OS</span>
            </Link>

            <div className="hidden md:block">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Your Body · Your Goals · Your AI Coach
              </p>
            </div>

            <div className="flex items-center gap-2">
              {canInstall && (
                <button
                  type="button"
                  onClick={promptInstall}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/15 px-3 text-xs font-semibold text-[var(--accent-primary)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install App</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={
                  theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
                }
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {authenticated && user?.role === 'ADMIN' && (
                <Link
                  href="/admin"
                  aria-label="Open admin console"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] hover:text-[var(--text-primary)] md:hidden"
                >
                  <ShieldCheck className="h-4 w-4" />
                </Link>
              )}

              <Link
                href="/settings"
                aria-label="Open settings"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:hidden"
              >
                <Settings className="h-4 w-4" />
              </Link>

              <Link
                href={authenticated ? '/settings' : '/login'}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {authenticated && user ? user.name.split(' ')[0] : 'Sign In'}
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10">
          <PageTransition routeKey={pathname}>{children}</PageTransition>
        </main>
        <SleepAlarmManager />
      </div>

      {/* Mobile Bottom Navigation (5 Primary Tabs) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="glass-nav fixed inset-x-0 bottom-0 z-40 border-t md:hidden"
        style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
      >
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'btn-tactile flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-medium',
                  active
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
