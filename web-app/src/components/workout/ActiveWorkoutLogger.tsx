'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  ActionButton,
  ErrorBanner,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSetDraft,
} from '@/lib/workout-draft-db';
import {
  calculateSessionVolumeKg,
  displayWeightToKg,
  formatVolumeFromKg,
  kgToDisplayWeight,
  type DisplayWeightUnit,
} from '@/lib/workout-math';

interface ActiveWorkoutLoggerProps {
  draft: ActiveWorkoutDraft;
  weightUnit: DisplayWeightUnit;
  isOnline: boolean;
  pendingSyncCount: number;
  isFinishing: boolean;
  onUpdateDraft: (next: ActiveWorkoutDraft, startRestFor?: { sec: number; label: string }) => void;
  onOpenExerciseLibrary: (mode: 'add' | 'replace', replaceIndex?: number) => void;
  onFinishWorkout: () => Promise<void>;
  onDiscardDraft: () => Promise<void>;
}

export function ActiveWorkoutLogger({
  draft,
  weightUnit,
  isOnline,
  pendingSyncCount,
  isFinishing,
  onUpdateDraft,
  onOpenExerciseLibrary,
  onFinishWorkout,
  onDiscardDraft,
}: ActiveWorkoutLoggerProps) {
  const [finishError, setFinishError] = useState<string | null>(null);
  const { completedSets, totalVolumeKg } = calculateSessionVolumeKg(
    draft.exercises.map((e) => ({
      sets: e.sets.map((s) => ({
        weight: s.weightKg,
        reps: s.reps,
        isCompleted: s.isCompleted,
      })),
    })),
  );

  const updateSetField = (
    exIdx: number,
    setIdx: number,
    patch: Partial<ActiveWorkoutSetDraft>,
    triggerTimer = false,
  ) => {
    const nextExercises = draft.exercises.map((ex, ei) => {
      if (ei !== exIdx) return ex;
      const nextSets = ex.sets.map((st, si) =>
        si === setIdx ? { ...st, ...patch } : st,
      );
      return { ...ex, sets: nextSets };
    });

    const targetEx = draft.exercises[exIdx];
    onUpdateDraft(
      { ...draft, exercises: nextExercises },
      triggerTimer && targetEx
        ? { sec: targetEx.restSeconds, label: targetEx.name }
        : undefined,
    );
  };

  const addSet = (exIdx: number) => {
    const nextExercises = draft.exercises.map((ex, ei) => {
      if (ei !== exIdx) return ex;
      const prev = ex.sets[ex.sets.length - 1];
      return {
        ...ex,
        sets: [
          ...ex.sets,
          {
            setNumber: ex.sets.length + 1,
            reps: prev?.reps ?? 10,
            weightKg: prev?.weightKg ?? 0,
            rpe: prev?.rpe ?? null,
            isCompleted: false,
          },
        ],
      };
    });
    onUpdateDraft({
      ...draft,
      exercises: nextExercises,
    });
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    const nextExercises = draft.exercises.map((ex, ei) => {
      if (ei !== exIdx || ex.sets.length <= 1) return ex;
      const filtered = ex.sets
        .filter((_, si) => si !== setIdx)
        .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
      return { ...ex, sets: filtered };
    });
    onUpdateDraft({
      ...draft,
      exercises: nextExercises,
    });
  };

  const removeExercise = (exIdx: number) => {
    const nextExercises = draft.exercises.filter((_, idx) => idx !== exIdx);
    onUpdateDraft({
      ...draft,
      exercises: nextExercises,
    });
  };

  const handleFinish = async () => {
    setFinishError(null);
    if (draft.exercises.length === 0) {
      setFinishError('Add at least one exercise before finishing.');
      return;
    }
    try {
      await onFinishWorkout();
    } catch (err) {
      setFinishError(
        err instanceof Error ? err.message : 'Unable to save workout session',
      );
    }
  };

  return (
    <SpecularCard className="space-y-4 border-[var(--accent-primary)]/40">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info">Active Session</StatusBadge>
            {!isOnline && (
              <StatusBadge tone="warning">
                <WifiOff className="mr-1 inline h-3 w-3" />
                Offline Queue ({pendingSyncCount})
              </StatusBadge>
            )}
          </div>
          <input
            type="text"
            aria-label="Workout session name"
            value={draft.name}
            onChange={(e) =>
              onUpdateDraft({
                ...draft,
                name: e.target.value,
              })
            }
            className="mt-2 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-base font-bold"
          />
          <p className="tabular-nums mt-1 text-xs text-[var(--text-secondary)]">
            {completedSets} sets completed ·{' '}
            {formatVolumeFromKg(totalVolumeKg, weightUnit)} total volume
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {draft.exercises.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenExerciseLibrary('add')}
              disabled={isFinishing}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 px-2.5 text-xs font-semibold text-[var(--accent-primary)] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Exercise
            </button>
          )}
          <button
            type="button"
            onClick={() => onDiscardDraft()}
            disabled={isFinishing}
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-medium text-[var(--status-danger)]"
          >
            Discard
          </button>
        </div>
      </div>

      {finishError && <ErrorBanner message={finishError} />}

      {draft.exercises.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center">
          <p className="text-sm text-[var(--text-secondary)]">
            Session ready. Add your first exercise from the Exercise Library.
          </p>
          <div className="mt-3">
            <ActionButton onClick={() => onOpenExerciseLibrary('add')}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Exercise
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {draft.exercises.map((exercise, exIdx) => (
            <div
              key={`${exercise.name}-${exIdx}`}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold">{exercise.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {exercise.muscleGroup} ·{' '}
                    {exercise.equipment.replaceAll('_', ' ')} ·{' '}
                    <span className="tabular-nums">
                      {exercise.restSeconds}s rest
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenExerciseLibrary('replace', exIdx)}
                    aria-label={`Replace ${exercise.name}`}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExercise(exIdx)}
                    aria-label={`Remove ${exercise.name}`}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem_2.75rem_2.75rem] items-center gap-1 px-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <span>Set</span>
                  <span>{weightUnit.toUpperCase()}</span>
                  <span>Reps</span>
                  <span>RPE</span>
                  <span className="text-center">Done</span>
                  <span />
                </div>

                {exercise.sets.map((st, setIdx) => {
                  const displayW = kgToDisplayWeight(st.weightKg, weightUnit);
                  return (
                    <div
                      key={st.setNumber}
                      className={`grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem_2.75rem_2.75rem] items-center gap-1 rounded-xl p-1 ${
                        st.isCompleted
                          ? 'bg-[var(--status-success)]/10'
                          : 'bg-[var(--bg-surface)]/50'
                      }`}
                    >
                      <span className="tabular-nums text-center text-xs font-semibold text-[var(--text-secondary)]">
                        {st.setNumber}
                      </span>

                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min={0}
                        aria-label={`${exercise.name} set ${st.setNumber} weight (${weightUnit})`}
                        value={displayW === 0 ? '' : displayW}
                        placeholder="0"
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const nextKg = Number.isFinite(raw)
                            ? displayWeightToKg(Math.max(0, raw), weightUnit)
                            : 0;
                          updateSetField(exIdx, setIdx, { weightKg: nextKg });
                        }}
                        className="tabular-nums min-h-[44px] w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />

                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={500}
                        aria-label={`${exercise.name} set ${st.setNumber} reps`}
                        value={st.reps === 0 ? '' : st.reps}
                        placeholder="0"
                        onChange={(e) => {
                          const parsed = Math.max(
                            0,
                            Math.min(500, Math.round(Number(e.target.value) || 0)),
                          );
                          updateSetField(exIdx, setIdx, { reps: parsed });
                        }}
                        className="tabular-nums min-h-[44px] w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />

                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min={0}
                        max={10}
                        aria-label={`${exercise.name} set ${st.setNumber} RPE`}
                        value={st.rpe ?? ''}
                        placeholder="—"
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            updateSetField(exIdx, setIdx, { rpe: null });
                            return;
                          }
                          const val = Math.max(0, Math.min(10, Number(raw)));
                          if (Number.isFinite(val)) {
                            updateSetField(exIdx, setIdx, { rpe: val });
                          }
                        }}
                        className="tabular-nums min-h-[44px] w-full min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 text-center text-xs [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />

                      <button
                        type="button"
                        aria-label={`Complete ${exercise.name} set ${st.setNumber}`}
                        aria-pressed={st.isCompleted}
                        onClick={() => {
                          const nextDone = !st.isCompleted;
                          updateSetField(
                            exIdx,
                            setIdx,
                            { isCompleted: nextDone },
                            nextDone,
                          );
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-center rounded-lg border transition ${
                          st.isCompleted
                            ? 'border-[var(--status-success)] bg-[var(--status-success)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        disabled={exercise.sets.length <= 1}
                        onClick={() => removeSet(exIdx, setIdx)}
                        aria-label={`Delete set ${st.setNumber}`}
                        className="flex min-h-[44px] w-full items-center justify-center rounded-lg text-[var(--text-muted)] disabled:opacity-30"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => addSet(exIdx)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  + Add Set
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <ActionButton
          variant="secondary"
          onClick={() => onOpenExerciseLibrary('add')}
          disabled={isFinishing}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add Exercise
        </ActionButton>
        <ActionButton onClick={handleFinish} loading={isFinishing}>
          <CheckCircle2 className="mr-1.5 h-4 w-4" />
          Finish &amp; Complete Session
        </ActionButton>
      </div>
    </SpecularCard>
  );
}
