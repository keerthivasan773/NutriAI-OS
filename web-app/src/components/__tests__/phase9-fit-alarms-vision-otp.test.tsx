import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  signAuthChallengeCookie,
  verifyAuthChallengeCookie,
} from '@/lib/server/bff';
import {
  computeSleepDurationHours,
  getTimezoneClockParts,
  playSleepAlarmTone,
} from '@/lib/audio/sleep-alarm-synth';
import { NotificationPreferencesPanel } from '@/components/settings/NotificationPreferencesPanel';
import { WearableSyncPanel } from '@/components/settings/WearableSyncPanel';
import { AccountPrivacyPanel } from '@/components/settings/AccountPrivacyPanel';
import { MealPhotoScanDrawer } from '@/components/nutrition/MealPhotoScanDrawer';

const pushMock = vi.fn();
const replaceMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

const analyzePhotoMutateAsync = vi.fn().mockResolvedValue({
  mealName: 'Paneer Tikka & Roti',
  mealType: 'DINNER',
  foods: [
    {
      name: 'Paneer Tikka',
      estimatedQuantity: 150,
      unit: 'g',
      calories: 380,
      protein: 27,
      carbs: 9,
      fat: 26,
      confidence: 0.91,
      catalogItemId: 'cat-paneer',
      catalogMatched: true,
    },
  ],
  totalCalories: 380,
  totalProtein: 27,
  totalCarbs: 9,
  totalFat: 26,
  confidence: 0.91,
  assumptions: ['Demo fallback estimate guided by dish hint.'],
  isEstimate: true,
  exifStripped: true,
  allergenWarnings: [],
  verificationWarnings: ['Low lighting warning check'],
  atwaterVerified: true,
  catalogMatchedCount: 1,
  isMockFallback: true,
});

const updatePrefsMutateAsync = vi.fn().mockResolvedValue({});
const syncGoogleFitMutateAsync = vi.fn().mockResolvedValue({
  syncLogId: 'sync-1',
  provider: 'GOOGLE_FIT',
  format: 'API_SYNC',
  status: 'SUCCESS',
  counts: { received: 2, imported: 2, deduped: 0, overlapped: 0, failed: 0 },
  latestDate: '2026-12-04',
  latestSteps: 10540,
  syncedAt: '2026-12-04T09:00:00.000Z',
});

vi.mock('@/hooks/use-phase6', () => ({
  useVapidConfigQuery: () => ({
    data: { configured: false, isPushConfigured: false, publicKey: null },
    isLoading: false,
    isError: false,
  }),
  useNotificationPreferencesQuery: () => ({
    data: {
      id: 'pref-1',
      channel: 'WEB_PUSH',
      mealReminders: true,
      breakfastTime: '08:30',
      lunchTime: '13:00',
      dinnerTime: '20:00',
      hydrationReminders: true,
      workoutReminders: true,
      workoutReminderTime: '18:00',
      weeklyReportAlert: true,
      quietHoursEnabled: false,
      quietHoursStart: '22:30',
      quietHoursEnd: '07:00',
      timezone: 'UTC',
      sleepReminderEnabled: true,
      sleepBedtime: '22:30',
      wakeAlarmEnabled: true,
      wakeAlarmTime: '06:30',
      sleepAlarmTone: 'SOFT_BELL',
      snoozeMinutes: 10,
      vapidConfigured: false,
      isPushConfigured: false,
    },
    isLoading: false,
    isError: false,
  }),
  usePushSubscriptionsQuery: () => ({
    data: { subscriptions: [] },
    isLoading: false,
  }),
  useWearableConnectionsQuery: () => ({
    data: {
      pwaDisclosure: 'PWA wearable bridge notice',
      providers: [
        {
          provider: 'GOOGLE_FIT',
          label: 'Google Fit',
          nativeBridgeRequired: false,
          pwaDisclosure: 'Direct OAuth step sync + Takeout CSV',
          supportedStreams: ['STEPS'],
        },
      ],
      connections: [],
      recentSyncLogs: [],
    },
    isLoading: false,
    isError: false,
  }),
  useGoogleFitStatusQuery: () => ({
    data: {
      configured: true,
      oauthConfigured: true,
      connected: true,
      status: 'CONNECTED',
      deviceLabel: 'Google Fit',
      scopes: ['STEPS'],
      hasRefreshToken: true,
      lastSyncedAt: '2026-12-04T08:00:00.000Z',
      lastSyncStatus: 'SUCCESS',
    },
    isLoading: false,
  }),
  usePhase6Mutations: () => ({
    analyzeMealPhoto: { mutateAsync: analyzePhotoMutateAsync, isPending: false },
    parseVoiceMeal: { mutateAsync: vi.fn(), isPending: false },
    lookupBarcode: { mutateAsync: vi.fn(), isPending: false },
    updateNotificationPreferences: {
      mutateAsync: updatePrefsMutateAsync,
      isPending: false,
    },
    registerPushSubscription: { mutateAsync: vi.fn(), isPending: false },
    deletePushSubscription: { mutateAsync: vi.fn(), isPending: false },
    dispatchTestNotification: { mutateAsync: vi.fn(), isPending: false },
    configureWearable: { mutateAsync: vi.fn(), isPending: false },
    deleteWearable: { mutateAsync: vi.fn(), isPending: false },
    importWearableData: { mutateAsync: vi.fn(), isPending: false },
    syncGoogleFitSteps: {
      mutateAsync: syncGoogleFitMutateAsync,
      isPending: false,
    },
  }),
}));

vi.mock('@/hooks/use-nutrition', () => ({
  useLogMealMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/use-session', () => ({
  useSession: () => ({
    authenticated: true,
    user: { id: 'u1', name: 'Test', email: 't@example.com', role: 'USER', planTier: 'FREE', hasPassword: true },
  }),
}));

function renderWithQc(ui: React.ReactElement) {
  const qc = new QueryClient();
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Phase 9 BFF Challenge Cookie, Sleep Alarms, Google Fit Sync, & AI Vision Drawer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signs and verifies HMAC auth challenge cookies and rejects tampering or expiry', () => {
    const nowMs = 1_700_000_000_000;
    const raw = signAuthChallengeCookie(
      {
        challengeId: '11111111-1111-4111-8111-111111111111',
        purpose: 'GOOGLE_SIGNUP',
        maskedEmail: 'a***e@gmail.com',
        isNewUser: true,
        expiresAt: new Date(nowMs + 600_000).toISOString(),
        returnTo: '/onboarding',
      },
      nowMs,
    );

    const valid = verifyAuthChallengeCookie(raw, nowMs + 5_000);
    expect(valid?.purpose).toBe('GOOGLE_SIGNUP');
    expect(valid?.isNewUser).toBe(true);

    // Expired
    expect(verifyAuthChallengeCookie(raw, nowMs + 700_000)).toBeNull();
    // Tampered
    expect(verifyAuthChallengeCookie(`${raw}x`, nowMs + 5_000)).toBeNull();
  });

  it('computes overnight sleep duration and safe timezone clock parts accurately', () => {
    expect(computeSleepDurationHours('22:30', '06:30')).toBe(8);
    expect(computeSleepDurationHours('23:15', '06:45')).toBe(7.5);
    const parts = getTimezoneClockParts('UTC', new Date('2026-12-04T06:30:00.000Z'));
    expect(parts).toEqual({ hhmm: '06:30', dateStr: '2026-12-04' });
    expect(playSleepAlarmTone('VIBRATE_ONLY')).toBe(false);
  });

  it('NotificationPreferencesPanel renders Daily Sleep & Wake-Up Alarms and saves alarm settings', async () => {
    renderWithQc(<NotificationPreferencesPanel enabled />);
    expect(screen.getByText('Daily Sleep & Wake-Up Alarms')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Preview Sound/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Preferences/i }));
    expect(updatePrefsMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        sleepReminderEnabled: true,
        sleepBedtime: '22:30',
        wakeAlarmEnabled: true,
        wakeAlarmTime: '06:30',
        sleepAlarmTone: 'SOFT_BELL',
        snoozeMinutes: 10,
      }),
    );
  });

  it('WearableSyncPanel renders 1-tap Google Fit step sync & AccountPrivacyPanel exposes Sign out all devices', async () => {
    renderWithQc(<WearableSyncPanel enabled />);
    const syncBtn = screen.getByRole('button', { name: /Sync Google Fit Steps/i });
    fireEvent.click(syncBtn);
    expect(syncGoogleFitMutateAsync).toHaveBeenCalledTimes(1);

    renderWithQc(<AccountPrivacyPanel authenticated />);
    expect(screen.getByRole('button', { name: /Sign out all devices/i })).toBeTruthy();
  });

  it('MealPhotoScanDrawer sends mealHint and surfaces isMockFallback, Atwater & Catalog Matched disclosures', async () => {
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'meal.png', {
      type: 'image/png',
    });
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:mock-preview'),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
    });

    renderWithQc(
      <MealPhotoScanDrawer
        open
        selectedDate="2026-12-04"
        defaultMealType="DINNER"
        onClose={vi.fn()}
        onStageToComposer={vi.fn()}
      />,
    );

    const fileInput = screen.getByLabelText(/Choose or capture meal photo/i);
    fireEvent.change(fileInput, { target: { files: [file] } });

    const hintInput = screen.getByLabelText(/Optional Dish Context Hint/i);
    fireEvent.change(hintInput, { target: { value: '150g paneer tikka' } });

    fireEvent.click(screen.getByRole('button', { name: /Analyze Meal Photo/i }));

    expect(analyzePhotoMutateAsync).toHaveBeenCalledWith({
      file,
      mealHint: '150g paneer tikka',
    });

    expect(await screen.findByText(/Simulated Demo Vision Fallback/i)).toBeTruthy();
    expect(screen.getByText('Atwater Macro-Checked')).toBeTruthy();
    expect(screen.getByText('Catalog Matched')).toBeTruthy();
  });
});
