'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { nutriApi } from '@/lib/api/client';
import type {
  OnboardingPayload,
  UpdateGoalsPayload,
  UpdateProfilePayload,
} from '@/lib/contracts/api';
import { SESSION_QUERY_KEY } from '@/hooks/use-session';
import { useAppStore } from '@/stores/app-store';
import { useOnboardingDraftStore } from '@/stores/onboarding-draft-store';

export const USER_PROFILE_QUERY_KEY = ['users', 'me', 'profile'] as const;
export const USER_GOALS_QUERY_KEY = ['users', 'me', 'goals'] as const;

export function useUserProfile(enabled = true) {
  const hydratePreferencesFromServer = useAppStore(
    (s) => s.hydratePreferencesFromServer,
  );

  const query = useQuery({
    queryKey: USER_PROFILE_QUERY_KEY,
    queryFn: () => nutriApi.getUserProfile(),
    enabled,
    staleTime: 30_000,
  });

  useEffect(() => {
    const profile = query.data?.profile;
    if (profile) {
      hydratePreferencesFromServer({
        themePreference: profile.themePreference,
        weightUnit: profile.weightUnit,
        lengthUnit: profile.lengthUnit,
      });
    }
  }, [query.data?.profile, hydratePreferencesFromServer]);

  return query;
}

export function useUserGoals(enabled = true) {
  return useQuery({
    queryKey: USER_GOALS_QUERY_KEY,
    queryFn: () => nutriApi.getUserGoals(),
    enabled,
    staleTime: 30_000,
  });
}

export function useCompleteOnboardingMutation() {
  const queryClient = useQueryClient();
  const resetDraft = useOnboardingDraftStore((s) => s.resetDraft);

  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: OnboardingPayload;
      idempotencyKey: string;
    }) => nutriApi.completeOnboarding(payload, idempotencyKey),
    onSuccess: async () => {
      resetDraft();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: USER_GOALS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['nutrition', 'daily'] }),
      ]);
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const hydratePreferencesFromServer = useAppStore(
    (s) => s.hydratePreferencesFromServer,
  );

  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      nutriApi.updateUserProfile(payload),
    onSuccess: async (data, variables) => {
      if (data.profile) {
        hydratePreferencesFromServer(
          {
            themePreference: data.profile.themePreference,
            weightUnit: data.profile.weightUnit,
            lengthUnit: data.profile.lengthUnit,
          },
          { forceTheme: variables.themePreference !== undefined },
        );
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['nutrition', 'daily'] }),
      ]);
    },
  });
}

export function useUpdateGoalsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateGoalsPayload) =>
      nutriApi.updateUserGoals(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: USER_GOALS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['nutrition', 'daily'] }),
      ]);
    },
  });
}
