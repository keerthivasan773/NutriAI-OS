'use client';

import React, { useState } from 'react';
import { Activity, Info, Link2, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  useGoogleFitStatusQuery,
  usePhase6Mutations,
  useWearableConnectionsQuery,
} from '@/hooks/use-phase6';
import type { WearableProvider } from '@/lib/contracts/api';
import { WearableImportModal } from '@/components/progress/WearableImportModal';

export function WearableSyncPanel({ enabled }: { enabled: boolean }) {
  const connectionsQuery = useWearableConnectionsQuery(enabled);
  const googleFitQuery = useGoogleFitStatusQuery(enabled);
  const mutations = usePhase6Mutations();

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [modalProvider, setModalProvider] = useState<WearableProvider>('GARMIN');
  const [fitSyncMessage, setFitSyncMessage] = useState<string | null>(null);
  const [fitSyncError, setFitSyncError] = useState<string | null>(null);

  if (!enabled) return null;

  if (connectionsQuery.isLoading) {
    return <CardSkeleton lines={4} />;
  }

  if (connectionsQuery.isError) {
    return (
      <ErrorBanner
        message={connectionsQuery.error.message}
        onRetry={() => connectionsQuery.refetch()}
      />
    );
  }

  const data = connectionsQuery.data;
  if (!data) return null;

  const gfit = googleFitQuery.data;
  const connMap = new Map(data.connections.map((c) => [c.provider, c]));

  async function handleSyncGoogleFit() {
    setFitSyncMessage(null);
    setFitSyncError(null);
    try {
      const res = await mutations.syncGoogleFitSteps.mutateAsync({});
      setFitSyncMessage(
        `Synced ${res.counts.imported} day(s)${res.latestSteps !== null ? ` · Latest: ${res.latestSteps.toLocaleString()} steps (${res.latestDate})` : ''}.`,
      );
    } catch (err) {
      setFitSyncError(
        err instanceof Error ? err.message : 'Unable to sync Google Fit steps.',
      );
    }
  }

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Google Fit Direct Step Sync</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Read-only activity scope (`fitness.activity.read`) with AES-256-GCM encrypted server tokens
            </p>
          </div>
          <StatusBadge tone={gfit?.connected ? 'success' : gfit?.oauthConfigured ? 'info' : 'warning'}>
            {gfit?.connected
              ? 'Connected'
              : gfit?.oauthConfigured
                ? 'Ready to Connect'
                : 'OAuth Unconfigured'}
          </StatusBadge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {gfit?.connected ? (
            <ActionButton
              type="button"
              loading={mutations.syncGoogleFitSteps.isPending}
              onClick={handleSyncGoogleFit}
            >
              <RefreshCw className="h-4 w-4" />
              Sync Google Fit Steps
            </ActionButton>
          ) : gfit?.oauthConfigured ? (
            <a
              href="/api/auth/google-fit?next=/settings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Link2 className="h-4 w-4" />
              Connect Google Fit
            </a>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Server Google OAuth credentials are not configured yet. You can still upload Google Takeout CSV exports via Import Wearable Data below.
            </p>
          )}
          {gfit?.lastSyncedAt && (
            <span className="tabular-nums text-xs text-[var(--text-muted)]">
              Last synced: {new Date(gfit.lastSyncedAt).toLocaleString()}
            </span>
          )}
        </div>

        {fitSyncMessage && (
          <p role="status" className="text-xs font-medium text-[var(--status-success)]">
            {fitSyncMessage}
          </p>
        )}
        {fitSyncError && <ErrorBanner message={fitSyncError} />}
      </SpecularCard>

      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Wearable Sync Connectors</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Normalized JSON/CSV activity, cardio &amp; weight import with hash &amp; overlap protection
              </p>
            </div>
          </div>
          <ActionButton
            type="button"
            onClick={() => {
              setModalProvider('GARMIN');
              setImportModalOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            Import Wearable Data
          </ActionButton>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-info)]" />
          <p>{data.pwaDisclosure}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {data.providers.map((cap) => {
            const activeConn = connMap.get(cap.provider);
            return (
              <div
                key={cap.provider}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {cap.label}
                    </span>
                    <StatusBadge
                      tone={activeConn ? 'success' : cap.nativeBridgeRequired ? 'warning' : 'neutral'}
                    >
                      {activeConn
                        ? activeConn.status
                        : cap.nativeBridgeRequired
                          ? 'Export Bridge'
                          : 'Disconnected'}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{cap.pwaDisclosure}</p>
                  {activeConn?.lastSyncedAt && (
                    <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                      Last synced: {new Date(activeConn.lastSyncedAt).toLocaleString()} (
                      {activeConn.lastSyncStatus ?? 'OK'})
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeConn ? (
                    <>
                      <ActionButton
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setModalProvider(cap.provider);
                          setImportModalOpen(true);
                        }}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Import Export
                      </ActionButton>
                      <button
                        type="button"
                        aria-label={`Disconnect ${cap.label}`}
                        onClick={() => mutations.deleteWearable.mutate(cap.provider)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        mutations.configureWearable.mutate({
                          provider: cap.provider,
                          deviceLabel: `${cap.label} PWA Export`,
                        })
                      }
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Connect {cap.label}
                    </ActionButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SpecularCard>

      <SpecularCard className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Recent Wearable Imports</h3>
          <StatusBadge tone="neutral">{data.recentSyncLogs.length} logs</StatusBadge>
        </div>
        {data.recentSyncLogs.length > 0 ? (
          <div className="space-y-2">
            {data.recentSyncLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {log.provider} ({log.importFormat})
                  </span>
                  <p className="tabular-nums text-[var(--text-secondary)]">
                    Imported {log.importedCount} · Deduped {log.dedupedCount} · Overlapped{' '}
                    {log.overlappedCount}
                  </p>
                </div>
                <StatusBadge tone={log.status === 'SUCCESS' ? 'success' : 'warning'}>
                  {log.status}
                </StatusBadge>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            No wearable export batches imported yet.
          </p>
        )}
      </SpecularCard>

      <WearableImportModal
        open={importModalOpen}
        defaultProvider={modalProvider}
        onClose={() => setImportModalOpen(false)}
      />
    </div>
  );
}
