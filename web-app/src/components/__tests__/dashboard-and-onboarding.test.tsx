import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

import { nutriApi } from '@/lib/api/client';
import { useAppStore } from '@/stores/app-store';
import { useOnboardingDraftStore } from '@/stores/onboarding-draft-store';
import HomeDashboardPage from '@/app/page';
import OnboardingPage from '@/app/onboarding/page';

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe('Dashboard v1 & Onboarding UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    useAppStore.setState({
      theme: 'dark',
      weightUnit: 'kg',
      lengthUnit: 'cm',
      selectedDate: '2026-12-02',
    });
    useOnboardingDraftStore.getState().resetDraft();
    vi.spyOn(nutriApi, 'getTransformationSummary').mockResolvedValue({
      hasActiveGoal: true,
      onboardingCompleted: true,
      liveStatus: 'INSUFFICIENT_DATA',
      hasSufficientData: false,
      weighInCount14d: 1,
      observedRateKgPerWeek: null,
      targetRateKgPerWeek: -0.5,
      recommendedCalorieDelta: 0,
      safetyFloorKcal: 1500,
      factsUsed: {},
      estimates: {},
      rationale: 'Log at least 2 weigh-ins spanning 7+ days to unlock trend velocity.',
      latestAssessment: null,
      hasPendingAdjustment: false,
    });
  });

  it('shows Onboarding CTA banner when onboardingCompletedAt is null and performs optimistic water logging', async () => {
    vi.spyOn(nutriApi, 'getSession').mockResolvedValue({
      authenticated: true,
      user: {
        id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        role: 'USER',
        planTier: 'FREE',
        onboardingCompletedAt: null,
      },
    });
    vi.spyOn(nutriApi, 'getUserProfile').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        role: 'USER',
        planTier: 'FREE',
        onboardingCompletedAt: null,
      },
      profile: null,
      latestMeasurement: null,
      activeGoal: null,
      onboardingCompleted: false,
    });
    const waterLogs = [{ amount: 500, unit: 'ml', timestamp: '2026-12-02T08:00:00Z' }];
    vi.spyOn(nutriApi, 'getDailyNutrition').mockImplementation(async () => ({
      date: '2026-12-02',
      summary: {
        totalCalories: 1200,
        totalProtein: 90,
        totalCarbs: 110,
        totalFat: 40,
      },
      goals: {
        calories: 2200,
        protein: 160,
        carbohydrates: 220,
        fat: 70,
        fiber: 30,
        sugar: 50,
        sodium: 2300,
        water: 2800,
      },
      meals: [],
      waterLogs: [...waterLogs],
    }));
    vi.spyOn(nutriApi, 'getDailyWorkout').mockResolvedValue(null);
    vi.spyOn(nutriApi, 'getAiStatus').mockResolvedValue({
      status: 'ok',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      isConfigured: true,
      timestamp: '2026-12-02T08:00:00Z',
    });
    const logWaterSpy = vi
      .spyOn(nutriApi, 'logWater')
      .mockImplementation(async (amountMl = 250) => {
        waterLogs.push({
          amount: amountMl,
          unit: 'ml',
          timestamp: '2026-12-02T09:00:00Z',
        });
      });

    renderWithQueryClient(<HomeDashboardPage />);

    expect(
      await screen.findByText('Complete Your Body Assessment'),
    ).toBeInTheDocument();
    expect(screen.getByText(/500 ml/)).toBeInTheDocument();

    const add500Btn = screen.getByRole('button', { name: /\+500ml/i });
    fireEvent.click(add500Btn);

    await waitFor(() => {
      expect(logWaterSpy).toHaveBeenCalledWith(500);
    });
    expect(await screen.findByText(/1000 ml/)).toBeInTheDocument();
  });

  it('renders active TransformationGoal and converts units to lb when synced from server profile', async () => {
    vi.spyOn(nutriApi, 'getSession').mockResolvedValue({
      authenticated: true,
      user: {
        id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        role: 'USER',
        planTier: 'PRO',
        onboardingCompletedAt: '2026-12-01T10:00:00Z',
      },
    });
    vi.spyOn(nutriApi, 'getUserProfile').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        role: 'USER',
        planTier: 'PRO',
        onboardingCompletedAt: '2026-12-01T10:00:00Z',
      },
      profile: {
        age: 28,
        sex: 'MALE',
        heightCm: 175,
        startingWeightKg: 82,
        currentWeightKg: 82,
        targetWeightKg: 75,
        activityLevel: 'MODERATELY_ACTIVE',
        experienceLevel: 'INTERMEDIATE',
        trainingEnvironment: 'GYM',
        availableEquipment: ['FULL_GYM'],
        dietaryPreferences: ['HIGH_PROTEIN'],
        allergies: [],
        regionalCuisine: 'PAN_INDIAN',
        sleepTargetHours: 7.5,
        wakeTime: '07:00',
        bedTime: '23:00',
        weightUnit: 'LB',
        lengthUnit: 'IN',
        themePreference: 'DARK',
        aiCoachTone: 'SUPPORTIVE',
        onboardingCompletedAt: '2026-12-01T10:00:00Z',
      },
      latestMeasurement: null,
      activeGoal: {
        id: 'g1',
        goalType: 'FAT_LOSS',
        targetRateKgPerWeek: -0.5,
        bmrKcal: 1779,
        tdeeKcal: 2757,
        targetCalories: 2207,
        targetProteinG: 164,
        targetCarbsG: 230,
        targetFatG: 68,
        targetFiberG: 31,
        targetWaterMl: 2870,
        calculationMethod: 'MIFFLIN_ST_JEOR',
        uncertaintyPct: 10,
        safetyFloorApplied: false,
        projectedMilestones: [
          {
            week: 4,
            projectedWeightKg: 80,
            label: 'Week 4 Estimate',
            isEstimate: true,
          },
        ],
        isActive: true,
      },
      onboardingCompleted: true,
    });
    vi.spyOn(nutriApi, 'getDailyNutrition').mockResolvedValue({
      date: '2026-12-02',
      summary: { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 },
      goals: {
        calories: 2207,
        protein: 164,
        carbohydrates: 230,
        fat: 68,
        fiber: 31,
        sugar: 50,
        sodium: 2300,
        water: 2870,
      },
      meals: [],
      waterLogs: [],
    });
    vi.spyOn(nutriApi, 'getDailyWorkout').mockResolvedValue(null);
    vi.spyOn(nutriApi, 'getAiStatus').mockResolvedValue({
      status: 'ok',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      isConfigured: true,
      timestamp: '2026-12-02T08:00:00Z',
    });

    renderWithQueryClient(<HomeDashboardPage />);

    expect(await screen.findByText('Fat Loss')).toBeInTheDocument();
    expect(screen.queryByText('Complete Your Body Assessment')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/176\.4 lb/)).toBeInTheDocument();
    });
    expect(screen.getByText('Estimate')).toBeInTheDocument();
  });

  it('walks through /onboarding steps, keeps biometric draft out of localStorage, and separates measured inputs from estimates', async () => {
    vi.spyOn(nutriApi, 'getSession').mockResolvedValue({
      authenticated: true,
      user: {
        id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        role: 'USER',
        planTier: 'FREE',
        onboardingCompletedAt: null,
      },
    });
    vi.spyOn(nutriApi, 'getUserProfile').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        role: 'USER',
        planTier: 'FREE',
        onboardingCompletedAt: null,
      },
      profile: null,
      latestMeasurement: null,
      activeGoal: null,
      onboardingCompleted: false,
    });

    renderWithQueryClient(<OnboardingPage />);

    expect(await screen.findByRole('heading', { name: 'Basics & Units' })).toBeInTheDocument();

    // Advance Step 1 -> Step 2
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByText('Measured Body Inputs')).toBeInTheDocument();

    // Verify draft is in sessionStorage and NOT localStorage
    expect(window.sessionStorage.getItem('nutriai-onboarding-draft')).not.toBeNull();
    expect(window.localStorage.getItem('nutriai-onboarding-draft')).toBeNull();

    // Skip optional measurements -> Step 3 -> Step 4 -> Step 5
    fireEvent.click(screen.getByRole('button', { name: /Skip Optional/i }));
    expect(await screen.findByText('Training Environment')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByText('Dietary Preferences')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByText('Your Measured Inputs')).toBeInTheDocument();
    expect(screen.getByText('Initial Calculated Estimates')).toBeInTheDocument();
  });
});
