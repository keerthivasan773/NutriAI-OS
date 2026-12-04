'use client';

import React, { useState } from 'react';
import { Info, Scale, Trash2 } from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type { WeightTrendResponse } from '@/lib/contracts/api';
import {
  formatSignedWeightDeltaKg,
  formatWeightFromKg,
  type WeightDisplayUnit,
} from '@/lib/progress-math';
import { formatLocalDateYYYYMMDD } from '@/lib/utils';

interface WeightTrendPanelProps {
  data?: WeightTrendResponse;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  weightUnit: WeightDisplayUnit;
  onRetry: () => void;
  onLogWeight: (input: {
    date: string;
    weight: number;
    weightUnit: 'KG' | 'LB';
    note?: string;
  }) => Promise<void>;
  onDeleteWeight: (id: string) => Promise<void>;
  isSubmitting: boolean;
}

export function WeightTrendPanel({
  data,
  isLoading,
  isError,
  errorMessage,
  weightUnit,
  onRetry,
  onLogWeight,
  onDeleteWeight,
  isSubmitting,
}: WeightTrendPanelProps) {
  const [date, setDate] = useState(formatLocalDateYYYYMMDD());
  const [weightInput, setWeightInput] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = Number(weightInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError(`Enter a valid weight in ${weightUnit}.`);
      return;
    }

    try {
      await onLogWeight({
        date,
        weight: parsed,
        weightUnit: weightUnit.toUpperCase() as 'KG' | 'LB',
        note: note.trim() || undefined,
      });
      setWeightInput('');
      setNote('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save weigh-in');
    }
  };

  const series = data?.series ?? [];
  const minKg = series.length > 0 ? Math.min(...series.map((s) => s.weightKg)) - 0.5 : 0;
  const maxKg = series.length > 0 ? Math.max(...series.map((s) => s.weightKg)) + 0.5 : 100;
  const spanKg = Math.max(1, maxKg - minKg);

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Weight &amp; 7-Day Moving Average</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily weigh-ins smoothed into a 7-day rolling curve ({weightUnit.toUpperCase()})
            </p>
          </div>
        </div>
        {data && (
          <StatusBadge
            tone={data.hasSufficientTrendData ? 'success' : 'neutral'}
          >
            {data.count} weigh-in{data.count === 1 ? '' : 's'}
          </StatusBadge>
        )}
      </div>

      {isError && (
        <ErrorBanner
          message={errorMessage ?? 'Unable to load weight trend'}
          onRetry={onRetry}
        />
      )}

      <form
        onSubmit={handleSubmit}
        className="grid gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 sm:grid-cols-4"
      >
        <div>
          <label className="mb-1 block text-xs text-[var(--text-secondary)]">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--text-secondary)]">
            Weight ({weightUnit})
          </label>
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            placeholder={weightUnit === 'lb' ? '175.0' : '79.5'}
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--text-secondary)]">
            Note (optional)
          </label>
          <input
            type="text"
            placeholder="Fasted morning"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
        </div>
        <div className="flex items-end">
          <ActionButton type="submit" loading={isSubmitting} className="w-full">
            Log Weight
          </ActionButton>
        </div>
      </form>

      {formError && <ErrorBanner message={formError} />}

      {isLoading ? (
        <div className="skeleton-shimmer h-36 rounded-xl" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Latest</p>
              <p className="tabular-nums mt-1 text-lg font-bold">
                {data?.latestWeightKg != null
                  ? formatWeightFromKg(data.latestWeightKg, weightUnit)
                  : '--'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">7-Day Average</p>
              <p className="tabular-nums mt-1 text-lg font-bold">
                {data?.rolling7dAvgKg != null
                  ? formatWeightFromKg(data.rolling7dAvgKg, weightUnit)
                  : '--'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Weekly Rate</p>
              <p className="tabular-nums mt-1 text-lg font-bold">
                {data?.hasSufficientTrendData && data.weeklyRateKg != null
                  ? `${formatSignedWeightDeltaKg(data.weeklyRateKg, weightUnit)}/wk`
                  : '--'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Total Delta</p>
              <p className="tabular-nums mt-1 text-lg font-bold">
                {data?.hasSufficientTrendData && data.totalDeltaKg != null
                  ? formatSignedWeightDeltaKg(data.totalDeltaKg, weightUnit)
                  : '--'}
              </p>
            </div>
          </div>

          {!data?.hasSufficientTrendData ? (
            <div className="flex items-start gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              <p>
                {data?.message ??
                  'Log at least 2 weigh-ins across different days to view your 7-day moving average trend delta.'}
              </p>
            </div>
          ) : (
            <div className="motion-enter rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
              <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
                Raw Weigh-Ins (dashed) vs. 7-Day Rolling Average (solid)
              </p>
              <svg
                viewBox="0 0 360 110"
                className="h-28 w-full"
                role="img"
                aria-label="Weight and 7-day rolling average chart"
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.4}
                  strokeDasharray="4 4"
                  strokeWidth="2"
                  points={series
                    .map((pt, idx) => {
                      const x =
                        series.length === 1
                          ? 180
                          : 12 + (idx / (series.length - 1)) * 336;
                      const y = 96 - ((pt.weightKg - minKg) / spanKg) * 82;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <polyline
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.5"
                  points={series
                    .map((pt, idx) => {
                      const x =
                        series.length === 1
                          ? 180
                          : 12 + (idx / (series.length - 1)) * 336;
                      const y =
                        96 - ((pt.rolling7dAvgKg - minKg) / spanKg) * 82;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              </svg>
            </div>
          )}

          {series.length > 0 && (
            <div className="space-y-1.5">
              {[...series]
                .reverse()
                .slice(0, 6)
                .map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                  >
                    <div>
                      <p className="tabular-nums text-sm font-semibold">
                        {formatWeightFromKg(entry.weightKg, weightUnit)}{' '}
                        <span className="text-xs font-normal text-[var(--text-muted)]">
                          (7d avg{' '}
                          {formatWeightFromKg(entry.rolling7dAvgKg, weightUnit)})
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {entry.date}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteWeight(entry.id)}
                      aria-label={`Delete weigh-in ${entry.date}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--status-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
            </div>
          )}
        </>
      )}
    </SpecularCard>
  );
}
