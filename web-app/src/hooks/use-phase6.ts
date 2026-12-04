'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { WearableProvider } from '@/lib/contracts/api';

export const phase6Keys = {
  vapid: ['notifications', 'vapid'] as const,
  notificationPreferences: ['notifications', 'preferences'] as const,
  pushSubscriptions: ['notifications', 'subscriptions'] as const,
  wearableConnections: ['wearables', 'connections'] as const,
  googleFitStatus: ['wearables', 'google-fit-status'] as const,
};

export function useVapidConfigQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase6Keys.vapid,
    queryFn: () => apiClient.getNotificationVapidKey(),
    enabled,
  });
}

export function useNotificationPreferencesQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase6Keys.notificationPreferences,
    queryFn: () => apiClient.getNotificationPreferences(),
    enabled,
  });
}

export function usePushSubscriptionsQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase6Keys.pushSubscriptions,
    queryFn: () => apiClient.listPushSubscriptions(),
    enabled,
  });
}

export function useWearableConnectionsQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase6Keys.wearableConnections,
    queryFn: () => apiClient.getWearableConnections(),
    enabled,
  });
}

export function useGoogleFitStatusQuery(enabled: boolean) {
  return useQuery({
    queryKey: phase6Keys.googleFitStatus,
    queryFn: () => apiClient.getGoogleFitStatus(),
    enabled,
  });
}

export function usePhase6Mutations() {
  const queryClient = useQueryClient();

  const analyzeMealPhoto = useMutation({
    mutationFn: (input: File | { file: File; mealHint?: string }) =>
      input instanceof File
        ? apiClient.analyzeMealPhoto(input)
        : apiClient.analyzeMealPhoto(input.file, input.mealHint),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const parseVoiceMeal = useMutation({
    mutationFn: (input: {
      transcript: string;
      mealTypeHint?: string;
      locale?: string;
    }) => apiClient.parseVoiceMeal(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const lookupBarcode = useMutation({
    mutationFn: (code: string) => apiClient.lookupFoodByBarcode(code),
  });

  const updateNotificationPreferences = useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiClient.updateNotificationPreferences(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.notificationPreferences,
      });
    },
  });

  const registerPushSubscription = useMutation({
    mutationFn: (input: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
      deviceLabel?: string;
      userAgent?: string;
    }) => apiClient.registerPushSubscription(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.pushSubscriptions,
      });
    },
  });

  const deletePushSubscription = useMutation({
    mutationFn: (id: string) => apiClient.deletePushSubscription(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.pushSubscriptions,
      });
    },
  });

  const dispatchTestNotification = useMutation({
    mutationFn: (
      type:
        | 'TEST'
        | 'MEAL_REMINDER'
        | 'HYDRATION'
        | 'WORKOUT'
        | 'SLEEP_BEDTIME'
        | 'WAKE_UP_ALARM' = 'TEST',
    ) => apiClient.dispatchTestNotification(type),
  });

  const syncGoogleFitSteps = useMutation({
    mutationFn: (input: { startDate?: string; endDate?: string } = {}) =>
      apiClient.syncGoogleFitSteps(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.googleFitStatus,
      });
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.wearableConnections,
      });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });

  const configureWearable = useMutation({
    mutationFn: (input: {
      provider: WearableProvider;
      status?: 'CONNECTED' | 'PAUSED' | 'DISCONNECTED';
      deviceLabel?: string;
      scopes?: Array<'STEPS' | 'CARDIO' | 'WEIGHT'>;
    }) => apiClient.configureWearableConnection(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.wearableConnections,
      });
    },
  });

  const deleteWearable = useMutation({
    mutationFn: (provider: WearableProvider) =>
      apiClient.deleteWearableConnection(provider),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.wearableConnections,
      });
    },
  });

  const importWearableData = useMutation({
    mutationFn: (input: Parameters<typeof apiClient.importWearableData>[0]) =>
      apiClient.importWearableData(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: phase6Keys.wearableConnections,
      });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
      void queryClient.invalidateQueries({ queryKey: ['user', 'profile'] });
    },
  });

  return {
    analyzeMealPhoto,
    parseVoiceMeal,
    lookupBarcode,
    updateNotificationPreferences,
    registerPushSubscription,
    deletePushSubscription,
    dispatchTestNotification,
    configureWearable,
    deleteWearable,
    importWearableData,
    syncGoogleFitSteps,
  };
}
