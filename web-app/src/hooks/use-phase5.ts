'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { nutriApi } from '@/lib/api/client';

export function useTransformationSummary(enabled: boolean) {
  return useQuery({
    queryKey: ['transformation', 'summary'],
    queryFn: () => nutriApi.getTransformationSummary(),
    enabled,
  });
}

export function useCurrentMealPlanQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['meal-plans', 'current'],
    queryFn: () => nutriApi.getCurrentMealPlan(),
    enabled,
  });
}

export function useCoachThreadsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['ai', 'coach', 'threads'],
    queryFn: () => nutriApi.getCoachThreads(),
    enabled,
  });
}

export function useCoachThreadQuery(threadId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['ai', 'coach', 'thread', threadId],
    queryFn: () => nutriApi.getCoachThread(threadId!),
    enabled: enabled && Boolean(threadId),
  });
}

export function useAiUsageQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['ai', 'usage'],
    queryFn: () => nutriApi.getAiUsage(),
    enabled,
  });
}

export function useWeeklyReportsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['reports', 'weekly'],
    queryFn: () => nutriApi.getWeeklyReports(),
    enabled,
  });
}

export function useWeeklyReportDetailQuery(
  reportId: string | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['reports', 'weekly', 'detail', reportId],
    queryFn: () => nutriApi.getWeeklyReportDetail(reportId!),
    enabled: enabled && Boolean(reportId),
  });
}

export function usePhase5Mutations() {
  const queryClient = useQueryClient();

  const evaluateTransformation = useMutation({
    mutationFn: (input?: {
      windowDays?: 14 | 21 | 28;
      includeAiRationale?: boolean;
    }) => nutriApi.evaluateTransformation(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['transformation'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const applyAdjustment = useMutation({
    mutationFn: (assessmentId: string) =>
      nutriApi.applyTransformationAdjustment(assessmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['transformation'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['nutrition'] });
    },
  });

  const dismissAssessment = useMutation({
    mutationFn: (assessmentId: string) =>
      nutriApi.dismissTransformationAssessment(assessmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['transformation'] });
    },
  });

  const generateMealPlan = useMutation({
    mutationFn: (input: {
      days?: number;
      mealsPerDay?: number;
      cuisinePreference?: string;
      maxCookingMinutes?: number;
      dailyBudget?: number;
      currency?: string;
      notes?: string;
    }) => nutriApi.generateMealPlan(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meal-plans'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const substituteMealSlot = useMutation({
    mutationFn: ({
      slotId,
      reason,
    }: {
      slotId: string;
      reason?: string;
    }) => nutriApi.substituteMealPlanSlot(slotId, { reason }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meal-plans'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const toggleGroceryItem = useMutation({
    mutationFn: ({
      planId,
      itemId,
      isChecked,
    }: {
      planId: string;
      itemId: string;
      isChecked: boolean;
    }) => nutriApi.toggleGroceryItem(planId, itemId, isChecked),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meal-plans'] });
    },
  });

  const createCoachThread = useMutation({
    mutationFn: (input: { title?: string; initialMessage?: string }) =>
      nutriApi.createCoachThread(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['ai', 'coach', 'threads'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const sendCoachMessage = useMutation({
    mutationFn: ({ threadId, content }: { threadId: string; content: string }) =>
      nutriApi.sendCoachMessage(threadId, content),
    onSuccess: async (_data, vars) => {
      await queryClient.invalidateQueries({
        queryKey: ['ai', 'coach', 'thread', vars.threadId],
      });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'coach', 'threads'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const workoutAssist = useMutation({
    mutationFn: (input: {
      mode: 'SWAP_EXERCISE' | 'ADJUST_FATIGUE' | 'FORM_CUE' | 'PROGRESSION';
      exerciseName?: string;
      equipmentAvailable?: string[];
      readinessScore?: number;
      painAreas?: string[];
      notes?: string;
    }) => nutriApi.getAiWorkoutAssist(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const generateWeeklyReport = useMutation({
    mutationFn: (weekStartDate?: string) =>
      nutriApi.generateWeeklyReport(weekStartDate),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reports', 'weekly'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  return {
    evaluateTransformation,
    applyAdjustment,
    dismissAssessment,
    generateMealPlan,
    substituteMealSlot,
    toggleGroceryItem,
    createCoachThread,
    sendCoachMessage,
    workoutAssist,
    generateWeeklyReport,
  };
}
