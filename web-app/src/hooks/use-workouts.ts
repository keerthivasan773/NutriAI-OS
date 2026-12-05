'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, nutriApi } from '@/lib/api/client';
import type {
  CreateCustomExercisePayload,
  ExerciseMovementPattern,
  ExperienceLevel,
  TrainingEnvironment,
  WorkoutSplitType,
} from '@/lib/contracts/api';
import {
  listQueuedWorkoutMutations,
  removeQueuedWorkoutMutation,
  type QueuedWorkoutMutation,
} from '@/lib/workout-draft-db';

export const WORKOUT_QUERY_KEYS = {
  daily: (date: string) => ['workouts', 'daily', date] as const,
  history: (limit = 15, offset = 0) =>
    ['workouts', 'history', limit, offset] as const,
  currentPlan: () => ['workouts', 'plans', 'current'] as const,
  prs: (exerciseName?: string) =>
    ['workouts', 'prs', exerciseName ?? 'all'] as const,
  overload: (planDayId?: string) =>
    ['workouts', 'overload', planDayId ?? 'active'] as const,
  exerciseHistory: (name: string) =>
    ['workouts', 'exercise-history', name] as const,
  catalog: (params: Record<string, unknown>) =>
    ['exercises', 'catalog', params] as const,
};

export async function flushQueuedWorkoutMutations(): Promise<{
  flushed: number;
  remaining: number;
  error: string | null;
}> {
  const queue = await listQueuedWorkoutMutations();
  let flushed = 0;
  let errorMsg: string | null = null;

  for (const item of queue) {
    try {
      await executeQueuedItem(item);
      await removeQueuedWorkoutMutation(item.id);
      flushed += 1;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        // Discarding unrecoverable 4xx item prevents permanently wedging the offline queue
        await removeQueuedWorkoutMutation(item.id);
        errorMsg = err.message;
        continue;
      }
      errorMsg =
        err instanceof Error
          ? err.message
          : 'Network error while syncing offline workouts';
      break;
    }
  }

  const remainingList = await listQueuedWorkoutMutations();
  return { flushed, remaining: remainingList.length, error: errorMsg };
}

async function executeQueuedItem(item: QueuedWorkoutMutation): Promise<void> {
  if (item.kind === 'UPDATE_SESSION') {
    await nutriApi.updateWorkoutSession(
      item.sessionId,
      item.payload,
      item.idempotencyKey,
    );
    return;
  }
  if (item.kind === 'COMPLETE_SESSION') {
    await nutriApi.completeWorkoutSession(
      item.sessionId,
      item.payload,
      item.idempotencyKey,
    );
    return;
  }
  if (item.kind === 'LOG_WORKOUT') {
    await nutriApi.logWorkout(item.payload, item.idempotencyKey);
  }
}

export function useWorkoutsData(selectedDate: string, enabled: boolean) {
  const dailyQuery = useQuery({
    queryKey: WORKOUT_QUERY_KEYS.daily(selectedDate),
    queryFn: () => nutriApi.getDailyWorkout(selectedDate),
    enabled,
  });

  const historyQuery = useQuery({
    queryKey: WORKOUT_QUERY_KEYS.history(15, 0),
    queryFn: () => nutriApi.getWorkoutHistory(15, 0),
    enabled,
  });

  const planQuery = useQuery({
    queryKey: WORKOUT_QUERY_KEYS.currentPlan(),
    queryFn: () => nutriApi.getCurrentWorkoutPlan(),
    enabled,
  });

  const prsQuery = useQuery({
    queryKey: WORKOUT_QUERY_KEYS.prs(),
    queryFn: () => nutriApi.getPersonalRecords(),
    enabled,
  });

  const overloadQuery = useQuery({
    queryKey: WORKOUT_QUERY_KEYS.overload(),
    queryFn: () => nutriApi.getOverloadSuggestions(),
    enabled,
  });

  return {
    dailyQuery,
    historyQuery,
    planQuery,
    prsQuery,
    overloadQuery,
  };
}

export function useExerciseCatalog(
  params: {
    q?: string;
    muscleGroup?: string;
    equipment?: string;
    movementPattern?: ExerciseMovementPattern;
    environment?: TrainingEnvironment;
    difficulty?: ExperienceLevel;
    scope?: 'ALL' | 'SYSTEM' | 'CUSTOM';
    limit?: number;
    offset?: number;
  },
  enabled: boolean,
) {
  return useQuery({
    queryKey: WORKOUT_QUERY_KEYS.catalog(params),
    queryFn: () => nutriApi.searchExerciseCatalog(params),
    enabled,
  });
}

export function useExerciseHistoryQuery(
  exerciseName: string | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: WORKOUT_QUERY_KEYS.exerciseHistory(exerciseName ?? ''),
    queryFn: () => nutriApi.getExerciseHistory(exerciseName!),
    enabled: Boolean(enabled && exerciseName),
  });
}

export function useWorkoutMutations() {
  const queryClient = useQueryClient();

  const invalidateWorkoutTree = async () => {
    await queryClient.invalidateQueries({ queryKey: ['workouts'] });
  };

  const generatePlan = useMutation({
    mutationFn: (input: {
      splitType: WorkoutSplitType;
      daysPerWeek: number;
      environment?: TrainingEnvironment;
      experienceLevel?: ExperienceLevel;
      availableEquipment?: string[];
      name?: string;
      activate?: boolean;
    }) => nutriApi.generateWorkoutPlan(input),
    onSuccess: invalidateWorkoutTree,
  });

  const activatePlan = useMutation({
    mutationFn: (planId: string) => nutriApi.activateWorkoutPlan(planId),
    onSuccess: invalidateWorkoutTree,
  });

  const startSession = useMutation({
    mutationFn: (input: Parameters<typeof nutriApi.startWorkoutSession>[0]) =>
      nutriApi.startWorkoutSession(input),
    onSuccess: invalidateWorkoutTree,
  });

  const updateSession = useMutation({
    mutationFn: (vars: {
      sessionId: string;
      payload: Parameters<typeof nutriApi.updateWorkoutSession>[1];
      idempotencyKey?: string;
    }) =>
      nutriApi.updateWorkoutSession(
        vars.sessionId,
        vars.payload,
        vars.idempotencyKey,
      ),
    onSuccess: invalidateWorkoutTree,
  });

  const logWorkout = useMutation({
    mutationFn: (vars: {
      payload: Parameters<typeof nutriApi.logWorkout>[0];
      idempotencyKey?: string;
    }) => nutriApi.logWorkout(vars.payload, vars.idempotencyKey),
    onSuccess: invalidateWorkoutTree,
  });

  const completeSession = useMutation({
    mutationFn: (vars: {
      sessionId: string;
      payload?: { durationMinutes?: number; notes?: string };
      idempotencyKey?: string;
    }) =>
      nutriApi.completeWorkoutSession(
        vars.sessionId,
        vars.payload,
        vars.idempotencyKey,
      ),
    onSuccess: invalidateWorkoutTree,
  });

  const deleteSession = useMutation({
    mutationFn: (sessionId: string) => nutriApi.deleteWorkoutSession(sessionId),
    onSuccess: invalidateWorkoutTree,
  });

  const createCustomExercise = useMutation({
    mutationFn: (input: CreateCustomExercisePayload) =>
      nutriApi.createCustomExercise(input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['exercises'] }),
  });

  const deleteCustomExercise = useMutation({
    mutationFn: (id: string) => nutriApi.deleteCustomExercise(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['exercises'] }),
  });

  return {
    generatePlan,
    activatePlan,
    startSession,
    updateSession,
    logWorkout,
    completeSession,
    deleteSession,
    createCustomExercise,
    deleteCustomExercise,
    invalidateWorkoutTree,
  };
}
