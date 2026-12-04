'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Download, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { useSession } from '@/hooks/use-session';
import { ApiError, nutriApi } from '@/lib/api/client';

export function AccountPrivacyPanel({
  authenticated,
  userRole,
  hasPassword: hasPasswordProp,
}: {
  authenticated: boolean;
  userRole?: string | null;
  hasPassword?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const effectiveHasPassword = hasPasswordProp ?? user?.hasPassword ?? true;

  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  if (!authenticated) return null;

  async function handleExport() {
    setExporting(true);
    setErrorMsg(null);
    setExportMessage(null);
    try {
      await nutriApi.downloadMyDataExport();
      setExportMessage('Account JSON archive downloaded cleanly.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to export account data.',
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleLogoutAllDevices() {
    setLoggingOutAll(true);
    setErrorMsg(null);
    try {
      await nutriApi.logoutAll();
      queryClient.clear();
      router.replace('/login');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to revoke active sessions right now.',
      );
      setLoggingOutAll(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (effectiveHasPassword && !password) {
      setErrorMsg('Enter your current password to confirm account deletion.');
      return;
    }
    if (!effectiveHasPassword && confirmText.trim() !== 'DELETE') {
      setErrorMsg("Type 'DELETE' in all caps to confirm Google account deletion.");
      return;
    }
    setDeleting(true);
    setErrorMsg(null);
    try {
      await nutriApi.deleteMyAccount(
        effectiveHasPassword ? password : { confirmText: confirmText.trim() },
      );
      await nutriApi.logout();
      queryClient.clear();
      router.replace('/login');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to delete account. Verify your confirmation and try again.',
      );
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      {userRole === 'ADMIN' && (
        <SpecularCard className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Platform Admin Console</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Manage users, global catalogs, AI cost telemetry &amp; audit logs
              </p>
            </div>
          </div>
          <Link href="/admin">
            <ActionButton variant="secondary">Open Admin Console</ActionButton>
          </Link>
        </SpecularCard>
      )}

      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Privacy &amp; Account Data</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Download your personal records or erase account credentials permanently
            </p>
          </div>
          <StatusBadge tone="neutral">M14 Privacy</StatusBadge>
        </div>

        <div className="flex flex-wrap gap-2">
          <ActionButton
            type="button"
            variant="secondary"
            loading={exporting}
            onClick={handleExport}
          >
            <Download className="h-4 w-4" />
            Export My Data (JSON)
          </ActionButton>
          <ActionButton
            type="button"
            variant="secondary"
            loading={loggingOutAll}
            onClick={handleLogoutAllDevices}
          >
            <LogOut className="h-4 w-4" />
            Sign out all devices
          </ActionButton>
          <ActionButton
            type="button"
            variant="danger"
            onClick={() => {
              setConfirmDeleteOpen((prev) => !prev);
              setErrorMsg(null);
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete My Account
          </ActionButton>
        </div>

        {exportMessage && (
          <p role="status" className="text-xs font-medium text-[var(--status-success)]">
            {exportMessage}
          </p>
        )}

        {confirmDeleteOpen && (
          <form
            onSubmit={handleDeleteAccount}
            className="space-y-3 rounded-xl border border-[var(--status-danger)]/40 bg-[var(--bg-elevated)] p-3"
          >
            <p className="text-xs font-medium text-[var(--status-danger)]">
              This revokes all sessions, push subscriptions, and wearable tokens immediately.
            </p>
            {effectiveHasPassword ? (
              <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
                Confirm Current Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
            ) : (
              <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
                Type DELETE to Confirm (Google Account)
                <input
                  type="text"
                  required
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
            )}
            <div className="flex gap-2">
              <ActionButton type="submit" variant="danger" loading={deleting}>
                Confirm Permanent Deletion
              </ActionButton>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  setPassword('');
                  setConfirmText('');
                }}
              >
                Cancel
              </ActionButton>
            </div>
          </form>
        )}

        {errorMsg && <ErrorBanner message={errorMsg} />}
      </SpecularCard>
    </div>
  );
}
