'use client';

import React, { useEffect, useState } from 'react';
import { Award, ChevronRight, History, Trash2, X } from 'lucide-react';
import {
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { useExerciseHistoryQuery } from '@/hooks/use-workouts';
import type {
  PersonalRecordsResponse,
  WorkoutHistoryResponse,
} from '@/lib/contracts/api';
import {
  formatWeightFromKg,
  type DisplayWeightUnit,
} from '@/lib/workout-math';

interface PrAndHistoryPanelProps {
  prsData?: PersonalRecordsResponse;
  historyData?: WorkoutHistoryResponse;
  isLoadingPrs: boolean;
  isErrorPrs?: boolean;
  prsErrorMessage?: string;
  onRetryPrs?: () => void;
  isLoadingHistory: boolean;
  isErrorHistory?: boolean;
  historyErrorMessage?: string;
  onRetryHistory?: () => void;
  weightUnit: DisplayWeightUnit;
  onDeleteSession: (sessionId: string) => Promise<void>;
  isDeletingId: string | null;
}

export function PrAndHistoryPanel({
  prsData,
  historyData,
  isLoadingPrs,
  isErrorPrs,
  prsErrorMessage,
  onRetryPrs,
  isLoadingHistory,
  isErrorHistory,
  historyErrorMessage,
  onRetryHistory,
  weightUnit,
  onDeleteSession,
  isDeletingId,
}: PrAndHistoryPanelProps) {
  const [selectedExerciseName, setSelectedExerciseName] = useState<string | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedExerciseName) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedExerciseName(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedExerciseName]);

  const exerciseHistoryQuery = useExerciseHistoryQuery(
    selectedExerciseName,
    Boolean(selectedExerciseName),
  );

  const handleDelete = async (sessionId: string) => {
    setDeleteError(null);
    try {
      await onDeleteSession(sessionId);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete workout session',
      );
    }
  };

  return (
    <div className="space-y-4">
      <SpecularCard className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold">Personal Records</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Max Weight, Estimated 1RM (Epley 1–12 reps), &amp; Best Volume Set
              </p>
            </div>
          </div>
        </div>

        {isErrorPrs && (
          <ErrorBanner
            message={prsErrorMessage ?? 'Unable to load personal records'}
            onRetry={onRetryPrs}
          />
        )}

        {isLoadingPrs ? (
          <div className="skeleton-shimmer h-16 rounded-xl" />
        ) : (prsData?.records.length ?? 0) === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Complete your first weighted exercise session to record Personal
            Records.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {prsData?.records.slice(0, 8).map((pr) => {
              const displayVal =
                pr.recordType === 'MAX_VOLUME_SET'
                  ? `${Math.round(
                      weightUnit === 'lb' ? pr.value * 2.20462 : pr.value,
                    )} ${weightUnit}·reps`
                  : formatWeightFromKg(pr.value, weightUnit);

              const label =
                pr.recordType === 'ESTIMATED_1RM'
                  ? 'Estimated 1RM (Epley)'
                  : pr.recordType === 'MAX_VOLUME_SET'
                    ? 'Best Volume Set'
                    : 'Max Weight';

              return (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setSelectedExerciseName(pr.exerciseName)}
                  className="flex min-h-[44px] items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left hover:border-[var(--accent-primary)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {pr.exerciseName}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {label} · {pr.achievedDate.slice(0, 10)}
                    </p>
                  </div>
                  <div className="ml-2 flex shrink-0 items-center gap-1">
                    <span className="tabular-nums text-sm font-bold text-[var(--accent-primary)]">
                      {displayVal}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </SpecularCard>

      <SpecularCard className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="text-base font-semibold">Recent Sessions</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Deleting a session automatically reconciles Personal Records
            </p>
          </div>
        </div>

        {deleteError && <ErrorBanner message={deleteError} />}

        {isErrorHistory && (
          <ErrorBanner
            message={historyErrorMessage ?? 'Unable to load recent sessions'}
            onRetry={onRetryHistory}
          />
        )}

        {isLoadingHistory ? (
          <div className="skeleton-shimmer h-20 rounded-xl" />
        ) : (historyData?.data.length ?? 0) === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No completed workout sessions recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {historyData?.data.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">
                      {session.workoutName}
                    </p>
                    <StatusBadge
                      tone={
                        session.status === 'COMPLETED' ? 'success' : 'info'
                      }
                    >
                      {session.status}
                    </StatusBadge>
                  </div>
                  <p className="tabular-nums mt-0.5 text-xs text-[var(--text-muted)]">
                    {session.date} · {session.duration}m ·{' '}
                    {session.exercises.length} exercises · ~
                    {Math.round(session.caloriesBurned)} est. kcal
                  </p>
                  {session.exercises.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {session.exercises.slice(0, 4).map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => setSelectedExerciseName(ex.name)}
                          className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          {ex.name} ({ex.sets.length}s)
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isDeletingId === session.id}
                  onClick={() => handleDelete(session.id)}
                  aria-label={`Delete workout session ${session.workoutName}`}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SpecularCard>

      {selectedExerciseName && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedExerciseName} History`}
        >
          <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
              <div>
                <h3 className="text-base font-bold">{selectedExerciseName}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Completed Exercise History &amp; Epley Estimated 1RM
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExerciseName(null)}
                aria-label="Close exercise history"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {exerciseHistoryQuery.isLoading ? (
                <div className="skeleton-shimmer h-28 rounded-xl" />
              ) : exerciseHistoryQuery.isError ? (
                <ErrorBanner
                  message={exerciseHistoryQuery.error.message}
                  onRetry={() => exerciseHistoryQuery.refetch()}
                />
              ) : (exerciseHistoryQuery.data?.history.length ?? 0) === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
                  No completed sets recorded for {selectedExerciseName} yet.
                </p>
              ) : (
                exerciseHistoryQuery.data?.history.map((point) => (
                  <div
                    key={point.sessionId}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{point.workoutName}</p>
                      <span className="tabular-nums text-xs text-[var(--text-muted)]">
                        {point.date}
                      </span>
                    </div>
                    <p className="tabular-nums mt-1 text-xs text-[var(--text-secondary)]">
                      Top:{' '}
                      {point.topWeightKg !== null
                        ? formatWeightFromKg(point.topWeightKg, weightUnit)
                        : '--'}{' '}
                      · Est. 1RM (Epley):{' '}
                      {point.bestEstimated1RmKg !== null
                        ? formatWeightFromKg(point.bestEstimated1RmKg, weightUnit)
                        : '--'}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {point.sets.map((s) => (
                        <span
                          key={s.setNumber}
                          className="tabular-nums rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px]"
                        >
                          S{s.setNumber}:{' '}
                          {formatWeightFromKg(s.weightKg, weightUnit)} × {s.reps}
                          {s.rpe !== null ? ` @${s.rpe}` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
