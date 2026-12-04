'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { nutriApi } from '@/lib/api/client';

export const phase7Keys = {
  overview: ['admin', 'overview'] as const,
  users: (q?: string, includeDeleted?: boolean) =>
    ['admin', 'users', q ?? '', Boolean(includeDeleted)] as const,
  foods: (q?: string, scope?: string) =>
    ['admin', 'foods', q ?? '', scope ?? 'ALL'] as const,
  exercises: (q?: string, scope?: string) =>
    ['admin', 'exercises', q ?? '', scope ?? 'ALL'] as const,
  aiUsage: (days: number) => ['admin', 'ai-usage', days] as const,
  auditLogs: ['admin', 'audit-logs'] as const,
};

export function useAdminOverviewQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase7Keys.overview,
    queryFn: () => nutriApi.getAdminOverview(),
    enabled,
  });
}

export function useAdminUsersQuery(
  params: { q?: string; includeDeleted?: boolean },
  enabled: boolean,
) {
  return useQuery({
    queryKey: phase7Keys.users(params.q, params.includeDeleted),
    queryFn: () => nutriApi.getAdminUsers(params),
    enabled,
  });
}

export function useAdminFoodsQuery(
  params: { q?: string; scope?: 'ALL' | 'GLOBAL' | 'CUSTOM' },
  enabled: boolean,
) {
  return useQuery({
    queryKey: phase7Keys.foods(params.q, params.scope),
    queryFn: () => nutriApi.getAdminFoods(params),
    enabled,
  });
}

export function useAdminExercisesQuery(
  params: { q?: string; scope?: 'ALL' | 'GLOBAL' | 'CUSTOM' },
  enabled: boolean,
) {
  return useQuery({
    queryKey: phase7Keys.exercises(params.q, params.scope),
    queryFn: () => nutriApi.getAdminExercises(params),
    enabled,
  });
}

export function useAdminAiUsageQuery(days: number, enabled: boolean) {
  return useQuery({
    queryKey: phase7Keys.aiUsage(days),
    queryFn: () => nutriApi.getAdminAiUsage(days),
    enabled,
  });
}

export function useAdminAuditLogsQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase7Keys.auditLogs,
    queryFn: () => nutriApi.getAdminAuditLogs(40),
    enabled,
  });
}

export function useAdminMutations() {
  const queryClient = useQueryClient();

  const invalidateAdmin = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
  };

  const updateUser = useMutation({
    mutationFn: (args: {
      id: string;
      input: { planTier?: 'FREE' | 'PRO'; role?: 'USER' | 'ADMIN'; isDeleted?: boolean };
    }) => nutriApi.updateAdminUser(args.id, args.input),
    onSuccess: invalidateAdmin,
  });

  const createFood = useMutation({
    mutationFn: (input: Record<string, unknown>) => nutriApi.createAdminFood(input),
    onSuccess: invalidateAdmin,
  });

  const updateFood = useMutation({
    mutationFn: (args: { id: string; input: Record<string, unknown> }) =>
      nutriApi.updateAdminFood(args.id, args.input),
    onSuccess: invalidateAdmin,
  });

  const deleteFood = useMutation({
    mutationFn: (id: string) => nutriApi.deleteAdminFood(id),
    onSuccess: invalidateAdmin,
  });

  const createExercise = useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      nutriApi.createAdminExercise(input),
    onSuccess: invalidateAdmin,
  });

  const updateExercise = useMutation({
    mutationFn: (args: { id: string; input: Record<string, unknown> }) =>
      nutriApi.updateAdminExercise(args.id, args.input),
    onSuccess: invalidateAdmin,
  });

  const deleteExercise = useMutation({
    mutationFn: (id: string) => nutriApi.deleteAdminExercise(id),
    onSuccess: invalidateAdmin,
  });

  return {
    updateUser,
    createFood,
    updateFood,
    deleteFood,
    createExercise,
    updateExercise,
    deleteExercise,
  };
}
