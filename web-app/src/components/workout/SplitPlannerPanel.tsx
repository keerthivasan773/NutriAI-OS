'use client';

import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Dumbbell,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  AVAILABLE_EQUIPMENT_OPTIONS,
  type CurrentWorkoutPlanResponse,
  type ExperienceLevel,
  type TrainingEnvironment,
  type WorkoutPlanDay,
  type WorkoutSplitType,
} from '@/lib/contracts/api';

interface SplitPlannerPanelProps {
  planData?: CurrentWorkoutPlanResponse;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  defaultEnvironment?: TrainingEnvironment | null;
  defaultExperienceLevel?: ExperienceLevel | null;
  defaultEquipment?: string[];
  onRetry: () => void;
  onGeneratePlan: (input: {
    splitType: WorkoutSplitType;
    daysPerWeek: number;
    environment?: TrainingEnvironment;
    experienceLevel?: ExperienceLevel;
    availableEquipment?: string[];
  }) => Promise<void>;
  onActivatePlan: (planId: string) => Promise<void>;
  onStartDay: (day: WorkoutPlanDay) => Promise<void>;
  onStartCustomSession: () => Promise<void>;
  isSubmitting: boolean;
}

const SPLIT_OPTIONS: Array<{
  value: WorkoutSplitType;
  label: string;
  recommendedDays: number;
  desc: string;
}> = [
  {
    value: 'FULL_BODY',
    label: 'Full Body',
    recommendedDays: 3,
    desc: '3 days/wk balanced strength & hypertrophy',
  },
  {
    value: 'UPPER_LOWER',
    label: 'Upper / Lower',
    recommendedDays: 4,
    desc: '4 days/wk high-frequency progression',
  },
  {
    value: 'PUSH_PULL_LEGS',
    label: 'Push / Pull / Legs',
    recommendedDays: 3,
    desc: '3 or 6 days/wk movement-pattern split',
  },
  {
    value: 'BRO_SPLIT',
    label: 'Muscle-Group Split',
    recommendedDays: 5,
    desc: '5 days/wk dedicated chest, back, legs, shoulders, arms',
  },
];

export function SplitPlannerPanel({
  planData,
  isLoading,
  isError,
  errorMessage,
  defaultEnvironment,
  defaultExperienceLevel,
  defaultEquipment,
  onRetry,
  onGeneratePlan,
  onActivatePlan,
  onStartDay,
  onStartCustomSession,
  isSubmitting,
}: SplitPlannerPanelProps) {
  const [showGenerator, setShowGenerator] = useState(false);
  const [splitType, setSplitType] = useState<WorkoutSplitType>('UPPER_LOWER');
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [environment, setEnvironment] = useState<TrainingEnvironment>(
    defaultEnvironment ?? 'GYM',
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    defaultExperienceLevel ?? 'BEGINNER',
  );
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>(
    defaultEquipment && defaultEquipment.length > 0
      ? defaultEquipment
      : ['BODYWEIGHT', 'DUMBBELLS'],
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const toggleEquipment = (eq: string) => {
    setSelectedEquipment((prev) =>
      prev.includes(eq) ? prev.filter((item) => item !== eq) : [...prev, eq],
    );
  };

  const runAction = async (fn: () => Promise<void>, fallbackMsg: string) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : fallbackMsg);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      await onGeneratePlan({
        splitType,
        daysPerWeek,
        environment,
        experienceLevel,
        availableEquipment: selectedEquipment,
      });
      setShowGenerator(false);
    }, 'Unable to generate workout split');
  };

  const activePlan = planData?.activePlan ?? null;
  const suggestedNextDay =
    activePlan?.days.find((d) => d.id === planData?.suggestedNextDayId) ??
    activePlan?.days[0] ??
    null;

  return (
    <SpecularCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Training Split &amp; Today&apos;s Session</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Equipment-aware weekly split aligned with your goals
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="secondary"
            onClick={() => setShowGenerator((prev) => !prev)}
            disabled={isSubmitting}
          >
            <Sparkles className="mr-1.5 h-4 w-4" />
            {activePlan ? 'New Split' : 'Generate Split'}
          </ActionButton>
          <ActionButton
            variant="ghost"
            onClick={() =>
              runAction(onStartCustomSession, 'Unable to start custom session')
            }
            disabled={isSubmitting}
          >
            Quick Custom
          </ActionButton>
        </div>
      </div>

      {isError && (
        <ErrorBanner
          message={errorMessage ?? 'Unable to load training plans'}
          onRetry={onRetry}
        />
      )}

      {actionError && <ErrorBanner message={actionError} />}

      {showGenerator && (
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Split Style
              </label>
              <select
                aria-label="Split Style"
                value={splitType}
                onChange={(e) => {
                  const val = e.target.value as WorkoutSplitType;
                  setSplitType(val);
                  const found = SPLIT_OPTIONS.find((s) => s.value === val);
                  if (found) setDaysPerWeek(found.recommendedDays);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                {SPLIT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Training Days / Week
              </label>
              <select
                aria-label="Training Days per Week"
                value={daysPerWeek}
                onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                {[2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>
                    {d} days / week
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Environment
              </label>
              <select
                aria-label="Training Environment"
                value={environment}
                onChange={(e) =>
                  setEnvironment(e.target.value as TrainingEnvironment)
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                <option value="GYM">Commercial Gym</option>
                <option value="HOME">Home Workout</option>
                <option value="MIXED">Mixed Gym &amp; Home</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Experience Level
              </label>
              <select
                aria-label="Experience Level"
                value={experienceLevel}
                onChange={(e) =>
                  setExperienceLevel(e.target.value as ExperienceLevel)
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                <option value="BEGINNER">Beginner (Capped safe volume)</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
              Available Equipment (Bodyweight always included)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_EQUIPMENT_OPTIONS.map((eq) => {
                const active = selectedEquipment.includes(eq);
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => toggleEquipment(eq)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {eq.replaceAll('_', ' ')}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <ActionButton
              variant="ghost"
              onClick={() => setShowGenerator(false)}
              disabled={isSubmitting}
            >
              Cancel
            </ActionButton>
            <ActionButton type="submit" loading={isSubmitting}>
              Build My Plan
            </ActionButton>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="skeleton-shimmer h-28 rounded-xl" />
      ) : activePlan ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{activePlan.name}</span>
                <StatusBadge tone="success">Active</StatusBadge>
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {activePlan.daysPerWeek} days/week · {activePlan.environment} ·{' '}
                {activePlan.experienceLevel}
              </p>
            </div>
            {suggestedNextDay && (
              <ActionButton
                onClick={() =>
                  runAction(
                    () => onStartDay(suggestedNextDay),
                    'Unable to start planned workout',
                  )
                }
                disabled={isSubmitting}
              >
                <Play className="mr-1.5 h-4 w-4" />
                Start {suggestedNextDay.name.split(' ')[0]} Day
              </ActionButton>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {activePlan.days.map((day) => {
              const isNext = day.id === suggestedNextDay?.id;
              return (
                <div
                  key={day.id}
                  className={`rounded-xl border p-3 ${
                    isNext
                      ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/5'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[var(--text-secondary)]">
                        Day {day.dayNumber} · ~{day.estimatedMinutes} min
                      </p>
                      <h3 className="text-sm font-semibold">{day.name}</h3>
                    </div>
                    {isNext && <StatusBadge tone="info">Up Next</StatusBadge>}
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                    {day.exercises.length} exercises ·{' '}
                    {day.exercises
                      .slice(0, 3)
                      .map((e) => e.exerciseName)
                      .join(', ')}
                    {day.exercises.length > 3 ? '...' : ''}
                  </p>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => onStartDay(day),
                          'Unable to launch workout day',
                        )
                      }
                      disabled={isSubmitting}
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      Launch Day {day.dayNumber}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {(planData?.savedPlans.length ?? 0) > 1 && (
            <div className="pt-1">
              <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                Switch Saved Split
              </p>
              <div className="flex flex-wrap gap-2">
                {planData?.savedPlans.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={p.isActive || isSubmitting}
                    onClick={() =>
                      runAction(
                        () => onActivatePlan(p.id),
                        'Unable to activate workout plan',
                      )
                    }
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                      p.isActive
                        ? 'border-[var(--status-success)]/60 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {p.isActive ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Calendar className="h-3.5 w-3.5" />
                    )}
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center">
          <Dumbbell className="mx-auto mb-2 h-6 w-6 text-[var(--accent-primary)]" />
          <p className="text-sm font-medium">No active workout split yet</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Generate an equipment-matched Push/Pull/Legs, Upper/Lower, or Full
            Body plan in seconds, or jump straight into a custom session.
          </p>
        </div>
      )}
    </SpecularCard>
  );
}
