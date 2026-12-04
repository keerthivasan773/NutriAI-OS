'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { nutriApi } from '@/lib/api/client';
import type { ProgressPhotoAngle } from '@/lib/contracts/api';
import { USER_PROFILE_QUERY_KEY } from './use-user-profile';

export const PHASE4_QUERY_KEYS = {
  activityDaily: (date: string) => ['activity', 'daily', date] as const,
  activitySummary: (range: '7d' | '30d') =>
    ['activity', 'summary', range] as const,
  weightTrend: (range: '7d' | '30d' | '90d' | 'all') =>
    ['progress', 'weight', range] as const,
  measurements: () => ['progress', 'measurements'] as const,
  photos: (angle?: ProgressPhotoAngle) =>
    ['progress', 'photos', angle ?? 'ALL'] as const,
  habitsDaily: (date: string) => ['habits', 'daily', date] as const,
  habitsSummary: (range: '7d' | '30d') =>
    ['habits', 'summary', range] as const,
  recoveryDaily: (date: string) => ['recovery', 'daily', date] as const,
  recoveryLogs: (range: '7d' | '30d') =>
    ['recovery', 'logs', range] as const,
};

export function useDailyActivityQuery(date: string, enabled: boolean) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.activityDaily(date),
    queryFn: () => nutriApi.getDailyActivity(date),
    enabled,
  });
}

export function useActivitySummaryQuery(
  range: '7d' | '30d',
  enabled: boolean,
) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.activitySummary(range),
    queryFn: () => nutriApi.getActivitySummary(range),
    enabled,
  });
}

export function useWeightTrendQuery(
  range: '7d' | '30d' | '90d' | 'all',
  enabled: boolean,
) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.weightTrend(range),
    queryFn: () => nutriApi.getWeightTrend(range),
    enabled,
  });
}

export function useMeasurementsQuery(enabled: boolean) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.measurements(),
    queryFn: () => nutriApi.getBodyMeasurements(20),
    enabled,
  });
}

export function useProgressPhotosQuery(
  angle: ProgressPhotoAngle | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.photos(angle),
    queryFn: () => nutriApi.getProgressPhotos(angle),
    enabled,
    // Refresh short-lived HMAC signed URLs well before 180s expiry
    refetchInterval: enabled ? 120_000 : false,
  });
}

export function useDailyHabitsQuery(date: string, enabled: boolean) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.habitsDaily(date),
    queryFn: () => nutriApi.getDailyHabits(date),
    enabled,
  });
}

export function useDailyRecoveryQuery(date: string, enabled: boolean) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.recoveryDaily(date),
    queryFn: () => nutriApi.getDailyRecovery(date),
    enabled,
  });
}

export function useRecoveryLogsQuery(
  range: '7d' | '30d',
  enabled: boolean,
) {
  return useQuery({
    queryKey: PHASE4_QUERY_KEYS.recoveryLogs(range),
    queryFn: () => nutriApi.getRecoveryLogs(range),
    enabled,
  });
}

export function usePhase4Mutations() {
  const queryClient = useQueryClient();

  const invalidateActivity = () =>
    queryClient.invalidateQueries({ queryKey: ['activity'] });
  const invalidateProgress = () =>
    queryClient.invalidateQueries({ queryKey: ['progress'] });
  const invalidateHabits = () =>
    queryClient.invalidateQueries({ queryKey: ['habits'] });
  const invalidateRecovery = () =>
    queryClient.invalidateQueries({ queryKey: ['recovery'] });

  const upsertDailyActivity = useMutation({
    mutationFn: nutriApi.upsertDailyActivity,
    onSuccess: invalidateActivity,
  });

  const logCardio = useMutation({
    mutationFn: nutriApi.logCardioSession,
    onSuccess: invalidateActivity,
  });

  const deleteCardio = useMutation({
    mutationFn: nutriApi.deleteCardioSession,
    onSuccess: invalidateActivity,
  });

  const logWeight = useMutation({
    mutationFn: nutriApi.logWeight,
    onSuccess: async () => {
      await Promise.all([
        invalidateProgress(),
        queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY }),
      ]);
    },
  });

  const deleteWeight = useMutation({
    mutationFn: nutriApi.deleteWeight,
    onSuccess: async () => {
      await Promise.all([
        invalidateProgress(),
        queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY }),
      ]);
    },
  });

  const logMeasurement = useMutation({
    mutationFn: nutriApi.logBodyMeasurement,
    onSuccess: async () => {
      await Promise.all([
        invalidateProgress(),
        queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY }),
      ]);
    },
  });

  const deleteMeasurement = useMutation({
    mutationFn: nutriApi.deleteBodyMeasurement,
    onSuccess: invalidateProgress,
  });

  const uploadPhoto = useMutation({
    mutationFn: nutriApi.uploadProgressPhoto,
    onSuccess: invalidateProgress,
  });

  const deletePhoto = useMutation({
    mutationFn: nutriApi.deleteProgressPhoto,
    onSuccess: invalidateProgress,
  });

  const toggleHabit = useMutation({
    mutationFn: nutriApi.toggleHabit,
    onSuccess: invalidateHabits,
  });

  const upsertRecovery = useMutation({
    mutationFn: nutriApi.upsertRecoveryLog,
    onSuccess: invalidateRecovery,
  });

  const reportInjury = useMutation({
    mutationFn: nutriApi.reportInjury,
    onSuccess: invalidateRecovery,
  });

  return {
    upsertDailyActivity,
    logCardio,
    deleteCardio,
    logWeight,
    deleteWeight,
    logMeasurement,
    deleteMeasurement,
    uploadPhoto,
    deletePhoto,
    toggleHabit,
    upsertRecovery,
    reportInjury,
  };
}
