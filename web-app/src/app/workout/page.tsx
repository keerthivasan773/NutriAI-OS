'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Dumbbell, Library, RefreshCw } from 'lucide-react';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  StatusBadge,
} from '@/components/ui/primitives';
import { ActiveWorkoutLogger } from '@/components/workout/ActiveWorkoutLogger';
import { ExerciseLibraryDrawer } from '@/components/workout/ExerciseLibraryDrawer';
import { OverloadSuggestionsPanel } from '@/components/workout/OverloadSuggestionsPanel';
import { PrAndHistoryPanel } from '@/components/workout/PrAndHistoryPanel';
import { RestTimerBar } from '@/components/workout/RestTimerBar';
import { SplitPlannerPanel } from '@/components/workout/SplitPlannerPanel';
import { WorkoutAssistDrawer } from '@/components/workout/WorkoutAssistDrawer';
import { useSession } from '@/hooks/use-session';
import { useUserProfile } from '@/hooks/use-user-profile';
import {
  flushQueuedWorkoutMutations,
  useWorkoutMutations,
  useWorkoutsData,
} from '@/hooks/use-workouts';
import type {
  ExerciseCatalogItem,
  UnlockedPersonalRecord,
  WorkoutPlanDay,
  WorkoutSession,
} from '@/lib/contracts/api';
import {
  clearActiveWorkoutDraft,
  enqueueWorkoutMutation,
  listQueuedWorkoutMutations,
  loadActiveWorkoutDraft,
  saveActiveWorkoutDraft,
  type ActiveWorkoutDraft,
  type ActiveWorkoutExerciseDraft,
} from '@/lib/workout-draft-db';
import { computeRemainingSeconds } from '@/lib/workout-math';
import { useAppStore } from '@/stores/app-store';

function createDraftFromSession(session: WorkoutSession): ActiveWorkoutDraft {
  return {
    id: 'current',
    sessionId: session.id,
    planDayId: session.planDayId ?? null,
    name: session.workoutName,
    date: session.date,
    startedAtMs: Date.now(),
    exercises: session.exercises.map((ex) => ({
      catalogItemId: ex.catalogItemId ?? null,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      movementPattern: ex.movementPattern,
      restSeconds: ex.restSeconds ?? 90,
      notes: ex.notes ?? null,
      sets: ex.sets.map((st) => ({
        setNumber: st.setNumber,
        reps: st.reps,
        weightKg: st.weight,
        rpe: st.rpe ?? null,
        isCompleted: st.isCompleted,
      })),
    })),
    restTimerEndsAtMs: null,
    restTimerLabel: null,
    restTimerPausedRemainingSec: null,
    updatedAtMs: Date.now(),
  };
}

function toDtoExercises(exercises: ActiveWorkoutExerciseDraft[]) {
  return exercises.map((ex) => ({
    ...(ex.catalogItemId ? { catalogItemId: ex.catalogItemId } : {}),
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    equipment: ex.equipment,
    movementPattern: ex.movementPattern,
    restSeconds: ex.restSeconds,
    ...(ex.notes ? { notes: ex.notes } : {}),
    sets: ex.sets.map((st) => ({
      setNumber: st.setNumber,
      reps: st.reps,
      weight: st.weightKg,
      ...(st.rpe !== null ? { rpe: st.rpe } : {}),
      isCompleted: st.isCompleted,
    })),
  }));
}

export default function WorkoutPage() {
  const { authenticated } = useSession();
  const selectedDate = useAppStore((s) => s.selectedDate);
  const weightUnit = useAppStore((s) => s.weightUnit);

  const profileQuery = useUserProfile(authenticated);
  const { dailyQuery, historyQuery, planQuery, prsQuery, overloadQuery } =
    useWorkoutsData(selectedDate, authenticated);
  const mutations = useWorkoutMutations();

  const [activeDraft, setActiveDraft] = useState<ActiveWorkoutDraft | null>(null);
  const [dismissedSessionId, setDismissedSessionId] = useState<string | null>(
    null,
  );
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [assistOpen, setAssistOpen] = useState(false);
  const [libraryMode, setLibraryMode] = useState<{
    mode: 'add' | 'replace';
    replaceIdx?: number;
  }>({ mode: 'add' });
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [unlockedPrsBanner, setUnlockedPrsBanner] = useState<
    UnlockedPersonalRecord[]
  >([]);
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const effectiveDraft: ActiveWorkoutDraft | null =
    activeDraft ??
    (dailyQuery.data &&
    dailyQuery.data.status === 'IN_PROGRESS' &&
    dailyQuery.data.id !== dismissedSessionId
      ? createDraftFromSession(dailyQuery.data)
      : null);

  // Recover IndexedDB active draft + monitor connectivity & queue
  useEffect(() => {
    if (!authenticated) return;
    let mounted = true;

    const initDraft = async () => {
      const saved = await loadActiveWorkoutDraft();
      const queued = await listQueuedWorkoutMutations();
      if (!mounted) return;
      if (saved) setActiveDraft(saved);
      setPendingSyncCount(queued.length);
    };
    initDraft();

    const handleOnline = async () => {
      setIsOnline(true);
      const res = await flushQueuedWorkoutMutations();
      if (!mounted) return;
      setPendingSyncCount(res.remaining);
      setSyncError(res.error);
      if (res.flushed > 0) {
        setSyncMessage(`Synced ${res.flushed} offline workout update(s).`);
        await mutations.invalidateWorkoutTree();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated]);

  if (!authenticated) {
    return (
      <HonestEmptyState
        icon={<Dumbbell className="h-5 w-5" />}
        title="Sign in to view your Workouts"
        description="Build equipment-aware training splits, track live sets with rest timers, unlock Personal Records, and view deterministic progressive overload recommendations."
        action={
          <Link href="/login">
            <ActionButton>Sign In</ActionButton>
          </Link>
        }
      />
    );
  }

  const updateDraft = (
    next: ActiveWorkoutDraft,
    startRestFor?: { sec: number; label: string },
  ) => {
    const now = Date.now();
    const withTimer: ActiveWorkoutDraft = startRestFor
      ? {
          ...next,
          restTimerEndsAtMs: now + startRestFor.sec * 1000,
          restTimerLabel: startRestFor.label,
          restTimerPausedRemainingSec: null,
          updatedAtMs: now,
        }
      : { ...next, updatedAtMs: now };
    setActiveDraft(withTimer);
    saveActiveWorkoutDraft(withTimer);
  };

  const handleStartDay = async (day: WorkoutPlanDay) => {
    setUnlockedPrsBanner([]);
    setCompletionBanner(null);
    const session = await mutations.startSession.mutateAsync({
      planDayId: day.id,
      date: selectedDate,
      weightUnit: weightUnit.toUpperCase() as 'KG' | 'LB',
    });
    const draft = createDraftFromSession(session);
    setActiveDraft(draft);
    await saveActiveWorkoutDraft(draft);
  };

  const handleStartCustomSession = async () => {
    setUnlockedPrsBanner([]);
    setCompletionBanner(null);
    try {
      const session = await mutations.startSession.mutateAsync({
        name: 'Custom Workout',
        date: selectedDate,
      });
      const draft = createDraftFromSession(session);
      setActiveDraft(draft);
      await saveActiveWorkoutDraft(draft);
    } catch {
      // Offline fallback: open local custom draft directly
      const offlineDraft: ActiveWorkoutDraft = {
        id: 'current',
        sessionId: null,
        planDayId: null,
        name: 'Custom Workout (Offline)',
        date: selectedDate,
        startedAtMs: Date.now(),
        exercises: [],
        restTimerEndsAtMs: null,
        restTimerLabel: null,
        restTimerPausedRemainingSec: null,
        updatedAtMs: Date.now(),
      };
      setActiveDraft(offlineDraft);
      await saveActiveWorkoutDraft(offlineDraft);
    }
  };

  const handleSelectCatalogExercise = (item: ExerciseCatalogItem) => {
    const template: ActiveWorkoutExerciseDraft = {
      catalogItemId: item.id,
      name: item.name,
      muscleGroup: item.primaryMuscle,
      equipment: item.equipment,
      movementPattern: item.movementPattern,
      restSeconds: item.defaultRestSeconds,
      sets: Array.from({ length: item.defaultSets }, (_, i) => ({
        setNumber: i + 1,
        reps: item.defaultRepMin,
        weightKg: 0,
        rpe: null,
        isCompleted: false,
      })),
    };

    const currentDraft: ActiveWorkoutDraft = effectiveDraft ?? {
      id: 'current',
      sessionId: null,
      planDayId: null,
      name: 'Custom Workout',
      date: selectedDate,
      startedAtMs: Date.now(),
      exercises: [],
      restTimerEndsAtMs: null,
      restTimerLabel: null,
      restTimerPausedRemainingSec: null,
      updatedAtMs: Date.now(),
    };

    const nextExercises =
      libraryMode.mode === 'replace' && libraryMode.replaceIdx !== undefined
        ? currentDraft.exercises.map((ex, idx) =>
            idx === libraryMode.replaceIdx ? template : ex,
          )
        : [...currentDraft.exercises, template];

    updateDraft({
      ...currentDraft,
      exercises: nextExercises,
    });
    setLibraryOpen(false);
  };

  const handleFinishWorkout = async () => {
    const draftToFinish = effectiveDraft;
    if (!draftToFinish) return;
    const elapsedMinutes = Math.max(
      1,
      Math.min(
        600,
        Math.round((Date.now() - draftToFinish.startedAtMs) / 60000),
      ),
    );
    const idempKey = `workout-finish-${draftToFinish.startedAtMs}`;

    try {
      let completed: WorkoutSession;
      if (draftToFinish.sessionId) {
        await mutations.updateSession.mutateAsync({
          sessionId: draftToFinish.sessionId,
          payload: {
            name: draftToFinish.name,
            duration: elapsedMinutes,
            weightUnit: 'KG',
            exercises: toDtoExercises(draftToFinish.exercises),
          },
        });
        completed = await mutations.completeSession.mutateAsync({
          sessionId: draftToFinish.sessionId,
          payload: { durationMinutes: elapsedMinutes },
          idempotencyKey: idempKey,
        });
      } else {
        completed = await mutations.logWorkout.mutateAsync({
          payload: {
            name: draftToFinish.name,
            date: draftToFinish.date,
            ...(draftToFinish.planDayId
              ? { planDayId: draftToFinish.planDayId }
              : {}),
            duration: elapsedMinutes,
            weightUnit: 'KG',
            exercises: toDtoExercises(draftToFinish.exercises),
          },
          idempotencyKey: idempKey,
        });
      }

      if (completed.newlyUnlockedPrs && completed.newlyUnlockedPrs.length > 0) {
        setUnlockedPrsBanner(completed.newlyUnlockedPrs);
      }
      setCompletionBanner(
        `${completed.workoutName} saved (${completed.duration} min · ~${Math.round(completed.caloriesBurned)} estimated kcal burned).`,
      );
      setDismissedSessionId(draftToFinish.sessionId);
      setActiveDraft(null);
      await clearActiveWorkoutDraft();
    } catch (err) {
      const offlineLike =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      if (offlineLike || (err instanceof TypeError && /fetch/i.test(err.message))) {
        if (draftToFinish.sessionId) {
          await enqueueWorkoutMutation({
            id: `upd-${draftToFinish.startedAtMs}`,
            kind: 'UPDATE_SESSION',
            sessionId: draftToFinish.sessionId,
            idempotencyKey: `${idempKey}-upd`,
            payload: {
              name: draftToFinish.name,
              duration: elapsedMinutes,
              weightUnit: 'KG',
              exercises: toDtoExercises(draftToFinish.exercises),
            },
            createdAtMs: Date.now(),
          });
          await enqueueWorkoutMutation({
            id: `cmp-${draftToFinish.startedAtMs}`,
            kind: 'COMPLETE_SESSION',
            sessionId: draftToFinish.sessionId,
            idempotencyKey: idempKey,
            payload: { durationMinutes: elapsedMinutes },
            createdAtMs: Date.now() + 1,
          });
        } else {
          await enqueueWorkoutMutation({
            id: `log-${draftToFinish.startedAtMs}`,
            kind: 'LOG_WORKOUT',
            idempotencyKey: idempKey,
            payload: {
              name: draftToFinish.name,
              date: draftToFinish.date,
              ...(draftToFinish.planDayId
                ? { planDayId: draftToFinish.planDayId }
                : {}),
              duration: elapsedMinutes,
              weightUnit: 'KG',
              exercises: toDtoExercises(draftToFinish.exercises),
            },
            createdAtMs: Date.now(),
          });
        }
        const q = await listQueuedWorkoutMutations();
        setPendingSyncCount(q.length);
        setSyncMessage(
          'Offline — workout queued locally and will sync automatically when online.',
        );
        setDismissedSessionId(draftToFinish.sessionId);
        setActiveDraft(null);
        await clearActiveWorkoutDraft();
        return;
      }
      throw err;
    }
  };

  const handleManualSync = async () => {
    setSyncError(null);
    const res = await flushQueuedWorkoutMutations();
    setPendingSyncCount(res.remaining);
    if (res.error) {
      setSyncError(res.error);
    }
    if (res.flushed > 0) {
      setSyncMessage(`Synced ${res.flushed} queued workout change(s).`);
      await mutations.invalidateWorkoutTree();
    }
  };

  const handleAdjustRest = (deltaSec: number) => {
    if (!effectiveDraft) return;
    if (effectiveDraft.restTimerPausedRemainingSec !== null) {
      const nextRem = Math.max(0, effectiveDraft.restTimerPausedRemainingSec + deltaSec);
      updateDraft({ ...effectiveDraft, restTimerPausedRemainingSec: nextRem });
      return;
    }
    const base = Math.max(Date.now(), effectiveDraft.restTimerEndsAtMs ?? Date.now());
    const nextEnd = Math.max(Date.now(), base + deltaSec * 1000);
    updateDraft({ ...effectiveDraft, restTimerEndsAtMs: nextEnd });
  };

  const handleTogglePauseRest = () => {
    if (!effectiveDraft) return;
    if (effectiveDraft.restTimerPausedRemainingSec !== null) {
      const nextEnd =
        Date.now() + effectiveDraft.restTimerPausedRemainingSec * 1000;
      updateDraft({
        ...effectiveDraft,
        restTimerEndsAtMs: nextEnd,
        restTimerPausedRemainingSec: null,
      });
    } else {
      const rem = computeRemainingSeconds(effectiveDraft.restTimerEndsAtMs);
      updateDraft({
        ...effectiveDraft,
        restTimerEndsAtMs: null,
        restTimerPausedRemainingSec: rem,
      });
    }
  };

  const handleSkipRest = () => {
    if (!effectiveDraft) return;
    updateDraft({
      ...effectiveDraft,
      restTimerEndsAtMs: null,
      restTimerPausedRemainingSec: null,
      restTimerLabel: null,
    });
  };

  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workout Engine</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Splits, live logger, PR tracking &amp; overload · Units:{' '}
            {weightUnit.toUpperCase()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingSyncCount > 0 && (
            <ActionButton variant="secondary" onClick={handleManualSync}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Sync ({pendingSyncCount})
            </ActionButton>
          )}
          <ActionButton
            variant="secondary"
            onClick={() => setAssistOpen(true)}
          >
            AI Assist
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() => {
              setLibraryMode({ mode: 'add' });
              setLibraryOpen(true);
            }}
          >
            <Library className="mr-1.5 h-4 w-4" />
            Exercise Library
          </ActionButton>
        </div>
      </div>

      {syncError && <ErrorBanner message={syncError} onRetry={handleManualSync} />}

      {syncMessage && (
        <div className="rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)]">
          {syncMessage}
        </div>
      )}

      {completionBanner && (
        <div className="rounded-xl border border-[var(--status-success)]/40 bg-[var(--status-success)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--status-success)]">
          {completionBanner}
        </div>
      )}

      {unlockedPrsBanner.length > 0 && (
        <div className="rounded-2xl border border-[var(--status-success)]/50 bg-[var(--status-success)]/10 p-3.5">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[var(--status-success)]" />
            <p className="text-sm font-bold text-[var(--status-success)]">
              New Personal Record{unlockedPrsBanner.length > 1 ? 's' : ''} Unlocked!
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unlockedPrsBanner.map((pr, idx) => (
              <StatusBadge key={idx} tone="success">
                {pr.exerciseName} · {pr.recordType}
              </StatusBadge>
            ))}
          </div>
        </div>
      )}

      {dailyQuery.isError && (
        <ErrorBanner
          message={dailyQuery.error.message}
          onRetry={() => dailyQuery.refetch()}
        />
      )}

      {effectiveDraft ? (
        <ActiveWorkoutLogger
          draft={effectiveDraft}
          weightUnit={weightUnit}
          isOnline={isOnline}
          pendingSyncCount={pendingSyncCount}
          isFinishing={
            mutations.updateSession.isPending ||
            mutations.completeSession.isPending ||
            mutations.logWorkout.isPending
          }
          onUpdateDraft={updateDraft}
          onOpenExerciseLibrary={(mode, replaceIdx) => {
            setLibraryMode({ mode, replaceIdx });
            setLibraryOpen(true);
          }}
          onFinishWorkout={handleFinishWorkout}
          onDiscardDraft={async () => {
            setDismissedSessionId(effectiveDraft.sessionId);
            setActiveDraft(null);
            await clearActiveWorkoutDraft();
          }}
        />
      ) : null}

      <RestTimerBar
        endsAtMs={effectiveDraft?.restTimerEndsAtMs ?? null}
        pausedRemainingSec={effectiveDraft?.restTimerPausedRemainingSec ?? null}
        label={effectiveDraft?.restTimerLabel ?? null}
        onAdjustSeconds={handleAdjustRest}
        onTogglePause={handleTogglePauseRest}
        onSkip={handleSkipRest}
      />

      {profileQuery.isLoading ? (
        <CardSkeleton lines={2} />
      ) : (
        <SplitPlannerPanel
          planData={planQuery.data}
          isLoading={planQuery.isLoading}
          isError={planQuery.isError}
          errorMessage={planQuery.error?.message}
          defaultEnvironment={profileQuery.data?.profile?.trainingEnvironment}
          defaultExperienceLevel={profileQuery.data?.profile?.experienceLevel}
          defaultEquipment={profileQuery.data?.profile?.availableEquipment}
          onRetry={() => planQuery.refetch()}
          onGeneratePlan={async (input) => {
            await mutations.generatePlan.mutateAsync(input);
          }}
          onActivatePlan={async (planId) => {
            await mutations.activatePlan.mutateAsync(planId);
          }}
          onStartDay={handleStartDay}
          onStartCustomSession={handleStartCustomSession}
          isSubmitting={
            mutations.generatePlan.isPending ||
            mutations.activatePlan.isPending ||
            mutations.startSession.isPending
          }
        />
      )}

      <OverloadSuggestionsPanel
        data={overloadQuery.data}
        isLoading={overloadQuery.isLoading}
        isError={overloadQuery.isError}
        errorMessage={overloadQuery.error?.message}
        weightUnit={weightUnit}
        onRetry={() => overloadQuery.refetch()}
      />

      <PrAndHistoryPanel
        prsData={prsQuery.data}
        historyData={historyQuery.data}
        isLoadingPrs={prsQuery.isLoading}
        isErrorPrs={prsQuery.isError}
        prsErrorMessage={prsQuery.error?.message}
        onRetryPrs={() => prsQuery.refetch()}
        isLoadingHistory={historyQuery.isLoading}
        isErrorHistory={historyQuery.isError}
        historyErrorMessage={historyQuery.error?.message}
        onRetryHistory={() => historyQuery.refetch()}
        weightUnit={weightUnit}
        isDeletingId={deletingId}
        onDeleteSession={async (sessionId) => {
          setDeletingId(sessionId);
          try {
            await mutations.deleteSession.mutateAsync(sessionId);
          } finally {
            setDeletingId(null);
          }
        }}
      />

      <WorkoutAssistDrawer
        open={assistOpen}
        onClose={() => setAssistOpen(false)}
      />

      <ExerciseLibraryDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelectExercise={handleSelectCatalogExercise}
        onCreateCustomExercise={(payload) =>
          mutations.createCustomExercise.mutateAsync(payload)
        }
        onDeleteCustomExercise={async (id) => {
          await mutations.deleteCustomExercise.mutateAsync(id);
        }}
      />
    </div>
  );
}
