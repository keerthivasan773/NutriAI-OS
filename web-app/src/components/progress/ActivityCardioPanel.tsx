'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Footprints, Flame, Link2, RefreshCw, Trash2 } from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  MetricProgressBar,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type {
  CardioActivityType,
  CardioIntensity,
  DailyActivityResponse,
  GoogleFitStatus,
  GoogleFitSyncResponse,
} from '@/lib/contracts/api';
import {
  formatDistanceFromKm,
  type LengthDisplayUnit,
} from '@/lib/progress-math';

interface ActivityCardioPanelProps {
  selectedDate: string;
  data?: DailyActivityResponse;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  lengthUnit: LengthDisplayUnit;
  onRetry: () => void;
  onSaveSteps: (input: {
    date: string;
    steps: number;
    includesCardioBurn: boolean;
  }) => Promise<void>;
  onLogCardio: (input: {
    activityType: CardioActivityType;
    intensity: CardioIntensity;
    startedAt: string;
    endedAt: string;
    distanceKm?: number;
  }) => Promise<void>;
  onDeleteCardio: (id: string) => Promise<void>;
  isSubmitting: boolean;
  googleFitStatus?: GoogleFitStatus;
  onSyncGoogleFit?: () => Promise<GoogleFitSyncResponse>;
  isSyncingGoogleFit?: boolean;
}

export function ActivityCardioPanel({
  selectedDate,
  data,
  isLoading,
  isError,
  errorMessage,
  lengthUnit,
  onRetry,
  onSaveSteps,
  onLogCardio,
  onDeleteCardio,
  isSubmitting,
  googleFitStatus,
  onSyncGoogleFit,
  isSyncingGoogleFit = false,
}: ActivityCardioPanelProps) {
  const [fitFeedback, setFitFeedback] = useState<string | null>(null);
  const [stepsInput, setStepsInput] = useState('8000');
  const [includesCardioBurn, setIncludesCardioBurn] = useState(false);
  const [activityType, setActivityType] =
    useState<CardioActivityType>('WALKING');
  const [intensity, setIntensity] = useState<CardioIntensity>('MODERATE');
  const [startTime, setStartTime] = useState('07:00');
  const [durationMins, setDurationMins] = useState('30');
  const [distanceInput, setDistanceInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const handleSaveSteps = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const steps = Math.round(Number(stepsInput));
    if (!Number.isFinite(steps) || steps < 0 || steps > 150000) {
      setActionError('Steps must be between 0 and 150,000.');
      return;
    }
    try {
      await onSaveSteps({
        date: selectedDate,
        steps,
        includesCardioBurn,
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to save daily steps',
      );
    }
  };

  const handleLogCardio = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const mins = Math.round(Number(durationMins));
    if (!Number.isFinite(mins) || mins < 1 || mins > 600) {
      setActionError('Cardio duration must be between 1 and 600 minutes.');
      return;
    }

    const startIso = `${selectedDate}T${startTime}:00.000Z`;
    const startMs = Date.parse(startIso);
    if (!startTime || !Number.isFinite(startMs)) {
      setActionError('Enter a valid start time before logging cardio.');
      return;
    }
    const endIso = new Date(startMs + mins * 60000).toISOString();
    const distRaw = Number(distanceInput);
    const distanceKm =
      distanceInput.trim() !== '' && Number.isFinite(distRaw) && distRaw >= 0
        ? lengthUnit === 'in'
          ? Math.round(distRaw * 1.609344 * 100) / 100
          : distRaw
        : undefined;

    try {
      await onLogCardio({
        activityType,
        intensity,
        startedAt: startIso,
        endedAt: endIso,
        distanceKm,
      });
      setDistanceInput('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to log cardio session',
      );
    }
  };

  const summary = data?.summary;

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Footprints className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Activity &amp; Cardio</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily steps &amp; cardio with overlap deduplication ({selectedDate})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {googleFitStatus?.connected && onSyncGoogleFit ? (
            <ActionButton
              type="button"
              variant="secondary"
              loading={isSyncingGoogleFit}
              onClick={async () => {
                setActionError(null);
                setFitFeedback(null);
                try {
                  const res = await onSyncGoogleFit();
                  setFitFeedback(
                    res.latestSteps !== null
                      ? `Google Fit synced ${res.latestSteps.toLocaleString()} steps (${res.latestDate}).`
                      : `Google Fit sync complete (${res.counts.imported} day(s)).`,
                  );
                } catch (err) {
                  setActionError(
                    err instanceof Error ? err.message : 'Unable to sync Google Fit steps.',
                  );
                }
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Google Fit
            </ActionButton>
          ) : googleFitStatus?.oauthConfigured ? (
            <a
              href="/api/auth/google-fit?next=/progress"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
            >
              <Link2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Connect Google Fit
            </a>
          ) : googleFitStatus ? (
            <Link
              href="/settings"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Link2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Google Fit Setup
            </Link>
          ) : null}
          {summary?.deduplicationApplied && (
            <StatusBadge tone="info">Double-Count Guard Active</StatusBadge>
          )}
        </div>
      </div>

      {fitFeedback && (
        <p role="status" className="text-xs font-medium text-[var(--status-success)]">
          {fitFeedback}
        </p>
      )}

      {isError && (
        <ErrorBanner
          message={errorMessage ?? 'Unable to load daily activity'}
          onRetry={onRetry}
        />
      )}

      {actionError && <ErrorBanner message={actionError} />}

      {isLoading ? (
        <div className="skeleton-shimmer h-24 rounded-xl" />
      ) : (
        <div className="space-y-3">
          <MetricProgressBar
            label={`Daily Steps (${(summary?.steps ?? 0).toLocaleString()} / ${(summary?.stepGoal ?? 8000).toLocaleString()})`}
            value={summary?.steps ?? 0}
            max={summary?.stepGoal ?? 8000}
            unit="steps"
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Active Minutes</p>
              <p className="tabular-nums mt-1 text-lg font-bold">
                {summary?.activeMinutes ?? 0} min
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Distance</p>
              <p className="tabular-nums mt-1 text-lg font-bold">
                {formatDistanceFromKm(summary?.distanceKm ?? 0, lengthUnit)}
              </p>
            </div>
            <div className="col-span-2 rounded-xl bg-[var(--bg-elevated)] p-3 sm:col-span-1">
              <div className="flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <p className="text-xs text-[var(--text-secondary)]">
                  Est. Net Active Burn
                </p>
              </div>
              <p className="tabular-nums mt-1 text-lg font-bold">
                ~{summary?.deduplicatedActiveCalories ?? 0} est. kcal
              </p>
            </div>
          </div>

          {summary?.deduplicationNote && (
            <p className="text-xs text-[var(--status-info)]">
              {summary.deduplicationNote}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <form
          onSubmit={handleSaveSteps}
          className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
        >
          <p className="text-xs font-semibold">Log Daily Steps</p>
          <input
            type="number"
            min={0}
            max={150000}
            aria-label="Daily steps count"
            value={stepsInput}
            onChange={(e) => setStepsInput(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={includesCardioBurn}
              onChange={(e) => setIncludesCardioBurn(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Wearable total already includes cardio burn</span>
          </label>
          <ActionButton type="submit" loading={isSubmitting} className="w-full">
            Save Steps
          </ActionButton>
        </form>

        <form
          onSubmit={handleLogCardio}
          className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
        >
          <p className="text-xs font-semibold">Log Cardio Session</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Cardio activity type"
              value={activityType}
              onChange={(e) =>
                setActivityType(e.target.value as CardioActivityType)
              }
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              <option value="WALKING">Walking</option>
              <option value="RUNNING">Running</option>
              <option value="CYCLING">Cycling</option>
              <option value="SWIMMING">Swimming</option>
              <option value="ROWING">Rowing</option>
              <option value="HIIT">HIIT</option>
              <option value="SPORTS">Sports</option>
            </select>
            <select
              aria-label="Cardio intensity"
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as CardioIntensity)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              <option value="LIGHT">Light</option>
              <option value="MODERATE">Moderate</option>
              <option value="VIGOROUS">Vigorous</option>
              <option value="MAX_EFFORT">Max Effort</option>
            </select>
            <input
              type="time"
              aria-label="Cardio start time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            />
            <input
              type="number"
              min={1}
              max={600}
              aria-label="Cardio duration minutes"
              value={durationMins}
              onChange={(e) => setDurationMins(e.target.value)}
              placeholder="Mins"
              className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            />
          </div>
          <input
            type="number"
            step="0.1"
            min={0}
            aria-label="Distance"
            value={distanceInput}
            onChange={(e) => setDistanceInput(e.target.value)}
            placeholder={`Optional distance (${lengthUnit === 'in' ? 'mi' : 'km'})`}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
          />
          <ActionButton
            type="submit"
            variant="secondary"
            loading={isSubmitting}
            className="w-full"
          >
            Log Cardio
          </ActionButton>
        </form>
      </div>

      {(data?.cardioSessions.length ?? 0) > 0 && (
        <div className="space-y-1.5">
          {data?.cardioSessions.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {c.activityType} · {c.durationMinutes} min
                </p>
                <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                  ~{Math.round(c.caloriesBurned)} est. kcal (MET {c.metValue})
                  {c.distanceKm != null
                    ? ` · ${formatDistanceFromKm(c.distanceKm, lengthUnit)}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteCardio(c.id)}
                aria-label={`Delete cardio session ${c.activityType}`}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </SpecularCard>
  );
}
