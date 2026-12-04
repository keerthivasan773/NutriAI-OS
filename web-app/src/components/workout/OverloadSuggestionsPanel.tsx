'use client';

import React from 'react';
import { ArrowUpRight, Info, ShieldAlert, TrendingUp } from 'lucide-react';
import {
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type {
  OverloadAction,
  OverloadSuggestionsResponse,
} from '@/lib/contracts/api';
import {
  formatWeightFromKg,
  type DisplayWeightUnit,
} from '@/lib/workout-math';

interface OverloadSuggestionsPanelProps {
  data?: OverloadSuggestionsResponse;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  weightUnit: DisplayWeightUnit;
  onRetry: () => void;
}

function badgeForAction(action: OverloadAction): {
  label: string;
  tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral';
} {
  switch (action) {
    case 'INCREASE_WEIGHT':
      return { label: 'Increase Weight', tone: 'success' };
    case 'INCREASE_REPS':
      return { label: 'Add Reps', tone: 'info' };
    case 'REDUCE_VOLUME':
      return { label: 'Trim Volume', tone: 'warning' };
    case 'RECOVERY_DELOAD':
      return { label: 'Recovery Deload', tone: 'danger' };
    case 'INSUFFICIENT_HISTORY':
      return { label: 'Insufficient History', tone: 'neutral' };
    default:
      return { label: 'Maintain Load', tone: 'neutral' };
  }
}

export function OverloadSuggestionsPanel({
  data,
  isLoading,
  isError,
  errorMessage,
  weightUnit,
  onRetry,
}: OverloadSuggestionsPanelProps) {
  return (
    <SpecularCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Progressive Overload Engine</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Deterministic progression based strictly on completed sessions
            </p>
          </div>
        </div>
        {data && (
          <StatusBadge tone={data.hasSufficientData ? 'success' : 'neutral'}>
            {data.completedSessionsCount} completed sessions
          </StatusBadge>
        )}
      </div>

      {isError && (
        <ErrorBanner
          message={errorMessage ?? 'Unable to compute progressive overload'}
          onRetry={onRetry}
        />
      )}

      {isLoading ? (
        <div className="space-y-2">
          <div className="skeleton-shimmer h-16 rounded-xl" />
          <div className="skeleton-shimmer h-16 rounded-xl" />
        </div>
      ) : !data || data.suggestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-secondary)]">
          Generate a split or complete workouts to track per-exercise progressive
          overload recommendations. At least 2 completed sessions per exercise
          are required before load increases are suggested.
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.suggestions.map((s) => {
            const badge = badgeForAction(s.action);
            return (
              <div
                key={s.exerciseName}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{s.exerciseName}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {s.reason}
                    </p>
                  </div>
                  <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                </div>

                {s.action !== 'INSUFFICIENT_HISTORY' &&
                  s.suggestedWeightKg !== null && (
                    <div className="tabular-nums mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        Next Target: {formatWeightFromKg(s.suggestedWeightKg, weightUnit)}
                        {s.suggestedTargetReps
                          ? ` × ${s.suggestedTargetReps} reps`
                          : ''}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        Confidence: {s.confidence}
                      </span>
                    </div>
                  )}

                {s.action === 'INSUFFICIENT_HISTORY' && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Info className="h-3.5 w-3.5" />
                    No overload delta projected yet ({s.sessionsAnalyzed}/2 sessions).
                  </p>
                )}

                {s.action === 'RECOVERY_DELOAD' && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--status-warning)]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Fatigue safeguard active — prioritize clean form over weight.
                  </p>
                )}

                {s.evidence.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.evidence.slice(0, 2).map((ev) => (
                      <span
                        key={ev.sessionId}
                        className="tabular-nums rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      >
                        {ev.date}: {formatWeightFromKg(ev.topWeightKg, weightUnit)} ·{' '}
                        {ev.avgReps} reps
                        {ev.avgRpe !== null ? ` @ RPE ${ev.avgRpe}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SpecularCard>
  );
}
