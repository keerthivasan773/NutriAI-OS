'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileUp, Loader2, Upload, X } from 'lucide-react';
import { ActionButton, ErrorBanner, StatusBadge } from '@/components/ui/primitives';
import { usePhase6Mutations } from '@/hooks/use-phase6';
import type { WearableImportResponse, WearableProvider } from '@/lib/contracts/api';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

const PROVIDERS: Array<{ value: WearableProvider; label: string }> = [
  { value: 'GOOGLE_FIT', label: 'Google Fit (Takeout CSV / JSON)' },
  { value: 'GARMIN', label: 'Garmin Connect' },
  { value: 'FITBIT', label: 'Fitbit' },
  { value: 'STRAVA', label: 'Strava' },
  { value: 'APPLE_HEALTH', label: 'Apple Health (Export)' },
  { value: 'HEALTH_CONNECT', label: 'Health Connect (Export)' },
];

export function WearableImportModal({
  open,
  defaultProvider = 'GARMIN',
  onClose,
}: {
  open: boolean;
  defaultProvider?: WearableProvider;
  onClose: () => void;
}) {
  const { importWearableData } = usePhase6Mutations();

  const [selectedProvider, setSelectedProvider] = useState<WearableProvider | null>(null);
  const provider = selectedProvider ?? defaultProvider;
  const [format, setFormat] = useState<'JSON' | 'CSV'>('JSON');
  const [payloadText, setPayloadText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<WearableImportResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  function loadSample() {
    setErrorMsg(null);
    setResult(null);
    const today = formatLocalDateYYYYMMDD();
    if (format === 'CSV') {
      setPayloadText(
        [
          'type,date,steps,activeMinutes,distanceKm,activityType,startedAt,endedAt,caloriesBurned,weightKg,externalId,note',
          `STEPS,${today},9240,46,6.8,,,,,,sample-steps-${today},`,
          `WEIGHT,${today},,,,,,,,73.9,,Synced Morning Weight`,
        ].join('\n'),
      );
    } else {
      setPayloadText(
        JSON.stringify(
          {
            dailyActivity: [
              {
                date: today,
                steps: 9240,
                activeMinutes: 46,
                distanceKm: 6.8,
                externalHash: `sample-steps-${today}`,
              },
            ],
            cardioSessions: [
              {
                activityType: 'RUNNING',
                intensity: 'MODERATE',
                startedAt: `${today}T06:00:00.000Z`,
                endedAt: `${today}T06:30:00.000Z`,
                distanceKm: 4.5,
                externalHash: `sample-run-${today}`,
              },
            ],
            weightEntries: [
              {
                date: today,
                weight: 73.9,
                weightUnit: 'KG',
                note: 'Synced Smart Scale',
              },
            ],
          },
          null,
          2,
        ),
      );
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg(null);
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    if (chosen.size > 512 * 1024) {
      setErrorMsg('Export file must be under 512 KB.');
      return;
    }
    const lowerName = chosen.name.toLowerCase();
    if (lowerName.endsWith('.csv')) {
      setFormat('CSV');
    } else if (lowerName.endsWith('.json')) {
      setFormat('JSON');
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPayloadText(reader.result);
      }
    };
    reader.readAsText(chosen);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    if (!payloadText.trim()) {
      setErrorMsg('Paste or upload a normalized JSON or CSV export payload first.');
      return;
    }

    try {
      if (format === 'CSV') {
        const res = await importWearableData.mutateAsync({
          provider,
          format: 'CSV',
          csvPayload: payloadText,
        });
        setResult(res);
      } else {
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(payloadText) as Record<string, unknown>;
        } catch {
          setErrorMsg('Invalid JSON syntax in export payload.');
          return;
        }
        const res = await importWearableData.mutateAsync({
          provider,
          format: 'JSON',
          dailyActivity: Array.isArray(parsed.dailyActivity)
            ? (parsed.dailyActivity as never)
            : undefined,
          cardioSessions: Array.isArray(parsed.cardioSessions)
            ? (parsed.cardioSessions as never)
            : undefined,
          weightEntries: Array.isArray(parsed.weightEntries)
            ? (parsed.weightEntries as never)
            : undefined,
        });
        setResult(res);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to import wearable data.',
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wearable-import-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="wearable-import-title" className="text-base font-bold text-[var(--text-primary)]">
              Import Normalized Wearable Data
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Deduplicated steps, cardio windows &amp; metric kg weigh-ins (max 500 rows)
            </p>
          </div>
          <button
            type="button"
            aria-label="Close wearable import modal"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
              Source Provider
              <select
                value={provider}
                onChange={(e) => setSelectedProvider(e.target.value as WearableProvider)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Export Format
              </span>
              <div className="flex gap-2">
                {(['JSON', 'CSV'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`min-h-[44px] flex-1 rounded-xl border text-xs font-semibold ${
                      format === fmt
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]">
              <FileUp className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>Upload .{format.toLowerCase()} Export</span>
              <input
                type="file"
                accept=".json,.csv,application/json,text/csv"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={loadSample}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Load Sample {format} Bundle
            </button>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="wearable-payload-textarea"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Normalized {format} Payload
            </label>
            <textarea
              id="wearable-payload-textarea"
              rows={6}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              placeholder={
                format === 'JSON'
                  ? '{"dailyActivity":[{"date":"2026-12-03","steps":9000}]}'
                  : 'type,date,steps\nSTEPS,2026-12-03,9000'
              }
              className="font-mono w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-primary)]"
            />
          </div>

          {errorMsg && <ErrorBanner message={errorMsg} />}

          {result && (
            <div className="space-y-2 rounded-xl border border-[var(--status-success)]/40 bg-[var(--bg-elevated)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--status-success)]">
                  <CheckCircle2 className="h-4 w-4" />
                  Sync {result.status}
                </span>
                <StatusBadge tone="info">{result.provider}</StatusBadge>
              </div>
              <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                Imported: {result.counts.imported} · Deduped: {result.counts.deduped} ·
                Overlapped: {result.counts.overlapped} · Failed: {result.counts.failed}
              </p>
            </div>
          )}

          <ActionButton
            type="submit"
            disabled={importWearableData.isPending}
            className="w-full"
          >
            {importWearableData.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importing Wearable Records...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Run Deduplicated Import
              </>
            )}
          </ActionButton>
        </form>
      </div>
    </div>
  );
}
