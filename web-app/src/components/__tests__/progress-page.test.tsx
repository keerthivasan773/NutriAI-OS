import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProgressPage from '@/app/progress/page';
import { nutriApi } from '@/lib/api/client';

vi.mock('@/hooks/use-session', () => ({
  useSession: () => ({
    authenticated: true,
    user: { id: 'user-1', name: 'Test Athlete', email: 'athlete@test.local' },
  }),
}));

vi.mock('@/hooks/use-user-profile', () => ({
  useUserProfile: () => ({
    isLoading: false,
    data: {
      profile: {
        weightUnit: 'KG',
        lengthUnit: 'CM',
      },
    },
  }),
}));

vi.mock('@/lib/api/client', () => ({
  nutriApi: {
    getWeightTrend: vi.fn(),
    getBodyMeasurements: vi.fn(),
    getProgressPhotos: vi.fn(),
    getDailyActivity: vi.fn(),
    getDailyHabits: vi.fn(),
    getDailyRecovery: vi.fn(),
    getDailyWorkout: vi.fn(),
    getWorkoutHistory: vi.fn(),
    getCurrentWorkoutPlan: vi.fn(),
    getPersonalRecords: vi.fn(),
    getOverloadSuggestions: vi.fn(),
  },
}));

function renderProgress() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ProgressPage />
    </QueryClientProvider>,
  );
}

describe('ProgressPage Phase 4 Hub', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(nutriApi.getWeightTrend).mockResolvedValue({
      range: '30d',
      unit: 'kg',
      count: 1,
      hasSufficientTrendData: false,
      trendStatus: 'INSUFFICIENT_DATA',
      latestWeightKg: 80.5,
      rolling7dAvgKg: 80.5,
      previous7dAvgKg: null,
      weeklyRateKg: null,
      totalDeltaKg: null,
      message:
        'Log at least 2 weigh-ins across different days to view your 7-day trend delta.',
      series: [
        {
          id: 'w1',
          date: '2026-12-02',
          loggedAt: '2026-12-02T07:00:00Z',
          weightKg: 80.5,
          rolling7dAvgKg: 80.5,
          source: 'MANUAL',
          note: null,
        },
      ],
      goalComparison: null,
    });
    vi.mocked(nutriApi.getBodyMeasurements).mockResolvedValue({
      count: 0,
      hasSufficientData: false,
      message: 'Record at least 2 body measurements to compare circumference changes.',
      latest: null,
      baseline: null,
      deltasFromPrevious: null,
      deltasFromBaseline: null,
      items: [],
    });
    vi.mocked(nutriApi.getProgressPhotos).mockResolvedValue({ items: [] });
    vi.mocked(nutriApi.getDailyActivity).mockResolvedValue({
      date: '2026-12-02',
      dailyLog: null,
      cardioSessions: [],
      summary: {
        steps: 8500,
        stepGoal: 8000,
        activeMinutes: 45,
        distanceKm: 6.2,
        isCalorieEstimate: true,
        stepsEstimatedCalories: 340,
        cardioEstimatedCalories: 0,
        workoutEstimatedCalories: 0,
        deduplicatedActiveCalories: 340,
        deduplicationApplied: false,
        deduplicationNote: null,
      },
    });
    vi.mocked(nutriApi.getDailyHabits).mockResolvedValue({
      date: '2026-12-02',
      completedCount: 1,
      totalCount: 4,
      completionPct: 25,
      encouragementMessage: 'Fresh start today — small steps build momentum.',
      habits: [
        {
          id: 'h1',
          habitKey: 'hydration_target',
          label: 'Hit Hydration Goal',
          completed: true,
          currentStreakDays: 3,
        },
      ],
    });
    vi.mocked(nutriApi.getDailyRecovery).mockResolvedValue({
      date: '2026-12-02',
      sleepTargetHours: 7.5,
      log: {
        id: 'r1',
        date: '2026-12-02',
        sleepHours: 7,
        sleepQuality: 4,
        sorenessScore: 3,
        stressScore: 2,
        energyScore: 3,
        painAreas: ['SHOULDER'],
        painSeverity: 8,
        sharpPain: true,
        readinessScore: 35,
        recommendation: 'REST_DAY',
        movementGuidance: [
          {
            movementPattern: 'PUSH',
            action: 'STOP',
            affectedRegions: ['SHOULDER'],
            guidance: 'Stop overhead pressing immediately.',
          },
        ],
        requiresMedicalAttention: true,
        disclaimer: 'Not medical advice or clinical diagnosis.',
        isClinicalDiagnostic: false,
        notes: null,
      },
      disclaimer: 'Not medical advice or clinical diagnosis.',
      isClinicalDiagnostic: false,
    });
    vi.mocked(nutriApi.getDailyWorkout).mockResolvedValue(null);
    vi.mocked(nutriApi.getWorkoutHistory).mockResolvedValue({
      data: [],
      meta: { limit: 15, offset: 0, total: 0 },
    });
    vi.mocked(nutriApi.getCurrentWorkoutPlan).mockResolvedValue({
      activePlan: null,
      suggestedNextDayId: null,
      savedPlans: [],
    });
    vi.mocked(nutriApi.getPersonalRecords).mockResolvedValue({ records: [] });
    vi.mocked(nutriApi.getOverloadSuggestions).mockResolvedValue({
      completedSessionsCount: 0,
      hasSufficientData: false,
      suggestions: [],
    });
  });

  it('honestly displays <2 weigh-in insufficient-trend state and switches to Habits & Recovery injury safety banner', async () => {
    renderProgress();

    expect(
      await screen.findByText(/Log at least 2 weigh-ins across different days/i),
    ).toBeInTheDocument();

    const recoveryTab = screen.getByRole('tab', {
      name: /Habits & Recovery/i,
    });
    fireEvent.click(recoveryTab);

    expect(
      await screen.findByText(/High-severity or sharp pain reported/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Stop overhead pressing immediately\./i),
    ).toBeInTheDocument();
  });
});
