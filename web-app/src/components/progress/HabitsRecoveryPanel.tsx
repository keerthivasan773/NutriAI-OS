'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Flame,
  HeartPulse,
  Moon,
  ShieldAlert,
} from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type {
  DailyHabitsResponse,
  DailyRecoveryResponse,
  SleepRecoveryLogItem,
} from '@/lib/contracts/api';
import { getReadinessTone } from '@/lib/progress-math';

interface HabitsRecoveryPanelProps {
  selectedDate: string;
  habitsData?: DailyHabitsResponse;
  isLoadingHabits: boolean;
  isErrorHabits: boolean;
  habitsErrorMessage?: string;
  onRetryHabits: () => void;
  onToggleHabit: (input: {
    date: string;
    habitKey: string;
    label: string;
    completed: boolean;
  }) => Promise<void>;
  recoveryData?: DailyRecoveryResponse;
  isLoadingRecovery: boolean;
  isErrorRecovery: boolean;
  recoveryErrorMessage?: string;
  onRetryRecovery: () => void;
  onSaveRecovery: (input: {
    date: string;
    sleepHours: number;
    sleepQuality: number;
    sorenessScore: number;
    stressScore: number;
    energyScore: number;
  }) => Promise<SleepRecoveryLogItem>;
  onReportInjury: (input: {
    date: string;
    painAreas: string[];
    painSeverity: number;
    sharpPain: boolean;
    notes?: string;
  }) => Promise<SleepRecoveryLogItem>;
  isSubmitting: boolean;
}

const PAIN_REGION_OPTIONS = [
  'SHOULDER',
  'LOWER_BACK',
  'KNEE',
  'ELBOW',
  'WRIST',
  'HIP',
  'ANKLE',
  'NECK',
] as const;

export function HabitsRecoveryPanel({
  selectedDate,
  habitsData,
  isLoadingHabits,
  isErrorHabits,
  habitsErrorMessage,
  onRetryHabits,
  onToggleHabit,
  recoveryData,
  isLoadingRecovery,
  isErrorRecovery,
  recoveryErrorMessage,
  onRetryRecovery,
  onSaveRecovery,
  onReportInjury,
  isSubmitting,
}: HabitsRecoveryPanelProps) {
  const [sleepHours, setSleepHours] = useState('7.5');
  const [sleepQuality, setSleepQuality] = useState('4');
  const [sorenessScore, setSorenessScore] = useState('2');
  const [stressScore, setStressScore] = useState('2');
  const [energyScore, setEnergyScore] = useState('4');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const [showInjuryForm, setShowInjuryForm] = useState(false);
  const [painArea, setPainArea] = useState('SHOULDER');
  const [painSeverity, setPainSeverity] = useState('6');
  const [sharpPain, setSharpPain] = useState(false);
  const [injuryNote, setInjuryNote] = useState('');
  const [habitError, setHabitError] = useState<string | null>(null);

  const handleToggle = async (
    habitKey: string,
    label: string,
    nextCompleted: boolean,
  ) => {
    setHabitError(null);
    try {
      await onToggleHabit({
        date: selectedDate,
        habitKey,
        label,
        completed: nextCompleted,
      });
    } catch (err) {
      setHabitError(err instanceof Error ? err.message : 'Unable to update habit');
    }
  };

  const handleSaveRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    const hrs = Number(sleepHours);
    if (!Number.isFinite(hrs) || hrs < 0 || hrs > 24) {
      setRecoveryError('Sleep hours must be between 0 and 24.');
      return;
    }
    try {
      await onSaveRecovery({
        date: selectedDate,
        sleepHours: hrs,
        sleepQuality: Number(sleepQuality),
        sorenessScore: Number(sorenessScore),
        stressScore: Number(stressScore),
        energyScore: Number(energyScore),
      });
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : 'Unable to save recovery check-in',
      );
    }
  };

  const handleSubmitInjury = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    try {
      await onReportInjury({
        date: selectedDate,
        painAreas: [painArea],
        painSeverity: Number(painSeverity),
        sharpPain,
        notes: injuryNote.trim() || undefined,
      });
      setShowInjuryForm(false);
      setInjuryNote('');
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : 'Unable to submit injury report',
      );
    }
  };

  const log = recoveryData?.log ?? null;

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Daily Habits &amp; Consistency</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {habitsData?.encouragementMessage ??
                  'Consistent small actions compound into long-term transformation.'}
              </p>
            </div>
          </div>
          {habitsData && (
            <StatusBadge tone="info">
              {habitsData.completedCount} / {habitsData.totalCount} today
            </StatusBadge>
          )}
        </div>

        {isErrorHabits && (
          <ErrorBanner
            message={habitsErrorMessage ?? 'Unable to load daily habits'}
            onRetry={onRetryHabits}
          />
        )}

        {habitError && <ErrorBanner message={habitError} />}

        {isLoadingHabits ? (
          <div className="skeleton-shimmer h-24 rounded-xl" />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {habitsData?.habits.map((h) => (
              <button
                key={h.habitKey}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleToggle(h.habitKey, h.label, !h.completed)}
                className={`flex min-h-[52px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                  h.completed
                    ? 'border-[var(--status-success)]/50 bg-[var(--status-success)]/10'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{h.label}</p>
                  <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                    Streak: {h.currentStreakDays} day
                    {h.currentStreakDays === 1 ? '' : 's'}
                  </p>
                </div>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                    h.completed
                      ? 'border-[var(--status-success)] bg-[var(--status-success)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {h.completed ? <Check className="h-4 w-4" /> : null}
                </span>
              </button>
            ))}
          </div>
        )}
      </SpecularCard>

      <SpecularCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Moon className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Sleep, Readiness &amp; Injury Safety</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Non-clinical heuristic check-in &amp; conservative movement guardrails
              </p>
            </div>
          </div>
          <ActionButton
            variant="secondary"
            onClick={() => setShowInjuryForm((prev) => !prev)}
          >
            <AlertTriangle className="mr-1.5 h-4 w-4" />
            Report Pain / Injury
          </ActionButton>
        </div>

        {isErrorRecovery && (
          <ErrorBanner
            message={recoveryErrorMessage ?? 'Unable to load recovery log'}
            onRetry={onRetryRecovery}
          />
        )}

        {recoveryError && <ErrorBanner message={recoveryError} />}

        {showInjuryForm && (
          <form
            onSubmit={handleSubmitInjury}
            className="space-y-3 rounded-xl border border-[var(--status-warning)]/50 bg-[var(--status-warning)]/10 p-3.5"
          >
            <p className="text-sm font-semibold">Report Acute or Persistent Pain</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                  Affected Region
                </label>
                <select
                  aria-label="Pain region"
                  value={painArea}
                  onChange={(e) => setPainArea(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
                >
                  {PAIN_REGION_OPTIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                  Severity (1 = mild, 10 = severe)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  aria-label="Pain severity"
                  value={painSeverity}
                  onChange={(e) => setPainSeverity(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
                />
              </div>
            </div>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={sharpPain}
                onChange={(e) => setSharpPain(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Sharp, shooting, or acute joint pain</span>
            </label>
            <input
              type="text"
              placeholder="Optional context (e.g. felt pinch on bottom of press)"
              value={injuryNote}
              onChange={(e) => setInjuryNote(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <ActionButton
                type="button"
                variant="ghost"
                onClick={() => setShowInjuryForm(false)}
              >
                Cancel
              </ActionButton>
              <ActionButton type="submit" loading={isSubmitting}>
                Get Safe Guidance
              </ActionButton>
            </div>
          </form>
        )}

        <form
          onSubmit={handleSaveRecovery}
          className="grid gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 sm:grid-cols-6"
        >
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Sleep (hrs)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={24}
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm"
            />
          </div>
          {[
            ['Quality (1-5)', sleepQuality, setSleepQuality],
            ['Soreness (1-5)', sorenessScore, setSorenessScore],
            ['Stress (1-5)', stressScore, setStressScore],
            ['Energy (1-5)', energyScore, setEnergyScore],
          ].map(([label, val, setter]) => (
            <div key={String(label)}>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                {String(label)}
              </label>
              <select
                value={val as string}
                onChange={(e) =>
                  (setter as React.Dispatch<React.SetStateAction<string>>)(
                    e.target.value,
                  )
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-sm"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={String(n)}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <div className="flex items-end">
            <ActionButton type="submit" loading={isSubmitting} className="w-full">
              Log Check-In
            </ActionButton>
          </div>
        </form>

        {isLoadingRecovery ? (
          <div className="skeleton-shimmer h-20 rounded-xl" />
        ) : log ? (
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HeartPulse className="h-5 w-5 text-[var(--accent-primary)]" />
                <span className="tabular-nums text-base font-bold">
                  Readiness: {log.readinessScore}/100
                </span>
              </div>
              <StatusBadge tone={getReadinessTone(log.recommendation)}>
                {log.recommendation.replaceAll('_', ' ')}
              </StatusBadge>
            </div>

            {log.requiresMedicalAttention && (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--status-danger)]/50 bg-[var(--status-danger)]/10 p-3 text-xs text-[var(--status-danger)]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  High-severity or sharp pain reported ({log.painAreas.join(', ')}).
                  Stop loading aggravating patterns immediately and consult a
                  qualified physician or physical therapist.
                </p>
              </div>
            )}

            <div className="grid gap-1.5 sm:grid-cols-2">
              {log.movementGuidance
                .filter((g) => g.action !== 'PROCEED')
                .map((g) => (
                  <div
                    key={g.movementPattern}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{g.movementPattern}</span>
                      <StatusBadge
                        tone={g.action === 'STOP' ? 'danger' : 'warning'}
                      >
                        {g.action}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      {g.guidance}
                    </p>
                  </div>
                ))}
            </div>

            <p className="text-[11px] text-[var(--text-muted)]">
              {log.disclaimer}
            </p>
          </div>
        ) : null}
      </SpecularCard>
    </div>
  );
}
