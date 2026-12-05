import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { nutriApi } from '@/lib/api/client';
import { CoachWorkspace } from '@/components/coach/CoachWorkspace';
import { MealPlannerPanel } from '@/components/nutrition/MealPlannerPanel';
import { WeeklyReportsPanel } from '@/components/progress/WeeklyReportsPanel';

function renderWithQc(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Phase 5 Coach, Meal Planner & Weekly Reports UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('requires explicit Confirm & Apply Target click (Human Authority) and renders quick chips + contextCitations', async () => {
    vi.spyOn(nutriApi, 'getTransformationSummary').mockResolvedValue({
      hasActiveGoal: true,
      onboardingCompleted: true,
      liveStatus: 'PLATEAU',
      hasSufficientData: true,
      weighInCount14d: 3,
      observedRateKgPerWeek: 0.0,
      targetRateKgPerWeek: -0.5,
      recommendedCalorieDelta: -200,
      safetyFloorKcal: 1200,
      factsUsed: {},
      estimates: {},
      rationale: 'Weight stalled over 14d despite 85% calorie adherence.',
      hasPendingAdjustment: true,
      latestAssessment: {
        id: 'assess-1',
        windowDays: 14,
        status: 'PLATEAU',
        weighInCount: 3,
        observedRateKgPerWeek: 0,
        targetRateKgPerWeek: -0.5,
        calorieAdherencePct: 85,
        workoutCompletionPct: 80,
        avgReadinessScore: 76,
        currentTargetCalories: 1500,
        recommendedCalorieDelta: -200,
        proposedTargetCalories: 1300,
        proposedProteinG: 135,
        proposedCarbsG: 100,
        proposedFatG: 40,
        safetyFloorApplied: false,
        safetyFloorKcal: 1200,
        rationale: 'Proposing -200 kcal/day.',
        factsUsed: {},
        estimates: {},
        evaluatedAt: '2026-12-03T08:00:00Z',
        appliedAt: null,
        dismissedAt: null,
      },
    });

    vi.spyOn(nutriApi, 'getAiUsage').mockResolvedValue({
      summary: { totalRequests: 2, totalPromptTokens: 70, totalResponseTokens: 200 },
      quota: {
        planTier: 'FREE',
        requestsToday: 2,
        maxRequestsPerDay: 30,
        remainingRequestsToday: 28,
      },
    });

    vi.spyOn(nutriApi, 'getCoachThreads').mockResolvedValue({
      items: [
        {
          id: 'thread-1',
          title: 'Plateau Review',
          lastMessageAt: '2026-12-03T08:00:00Z',
          messageCount: 2,
          lastPreview: 'You have sufficient protein consistency...',
          createdAt: '2026-12-03T08:00:00Z',
        },
      ],
    });

    vi.spyOn(nutriApi, 'getCoachThread').mockResolvedValue({
      thread: {
        id: 'thread-1',
        title: 'Plateau Review',
        lastMessageAt: '2026-12-03T08:00:00Z',
        createdAt: '2026-12-03T08:00:00Z',
      },
      messages: [
        {
          id: 'm1',
          role: 'USER',
          content: 'Why did my weight plateau?',
          createdAt: '2026-12-03T08:00:00Z',
        },
        {
          id: 'm2',
          role: 'ASSISTANT',
          content: 'Based on your 3 weigh-ins, short-term water shifts may mask fat loss.',
          structuredMeta: {
            contextCitations: [
              { source: 'WeightLog', summary: '3 weigh-ins (latest 64.0 kg)' },
            ],
            estimates: {
              isClinicalDiagnostic: false,
              safetyDisclaimer: 'Non-clinical coaching guidance.',
            },
          },
          createdAt: '2026-12-03T08:00:05Z',
        },
      ],
    });

    const applySpy = vi
      .spyOn(nutriApi, 'applyTransformationAdjustment')
      .mockResolvedValue({ applied: true });

    renderWithQc(<CoachWorkspace enabled />);

    expect(await screen.findByText(/Proposed Adjustment: -200 kcal\/day/)).toBeInTheDocument();
    expect(await screen.findByText(/WeightLog: 3 weigh-ins/)).toBeInTheDocument();
    expect(screen.getByText('What should I eat for dinner?')).toBeInTheDocument();

    const messagesFeed = screen.getByLabelText('Coach conversation messages');
    expect(messagesFeed.className).toContain('overflow-y-auto');
    expect(messagesFeed.className).toContain('h-[min(46dvh,380px)]');
    expect(applySpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Apply Target/i }));
    await waitFor(() => expect(applySpy).toHaveBeenCalledWith('assess-1'));
  });

  it('renders Weekly Meal Planner allergies & displays Weekly Report in-app', async () => {
    vi.spyOn(nutriApi, 'getCurrentMealPlan').mockResolvedValue({
      plan: {
        id: 'plan-1',
        name: '7-Day SOUTH_INDIAN Plan',
        startDate: '2026-12-03',
        endDate: '2026-12-09',
        targetCalories: 1800,
        targetProteinG: 130,
        targetCarbsG: 180,
        targetFatG: 55,
        cuisinePreference: 'SOUTH_INDIAN',
        maxCookingMinutes: 30,
        dailyBudget: null,
        currency: null,
        dietaryRestrictions: ['VEGETARIAN'],
        allergiesExcluded: ['PEANUTS', 'DAIRY'],
        days: [
          {
            id: 'day-1',
            dayNumber: 1,
            date: '2026-12-03',
            totalCalories: 1800,
            totalProteinG: 130,
            totalCarbsG: 180,
            totalFatG: 55,
            slots: [
              {
                id: 'slot-1',
                slotType: 'BREAKFAST',
                title: 'Vegetable Poha Bowl',
                cuisine: 'SOUTH_INDIAN',
                ingredients: [{ name: 'Flattened Rice', quantity: 70, unit: 'g' }],
                calories: 450,
                proteinG: 20,
                carbsG: 65,
                fatG: 10,
                prepMinutes: 15,
                isSubstituted: false,
              },
            ],
          },
        ],
        groceryItems: [
          {
            id: 'g-1',
            name: 'Flattened Rice',
            category: 'GRAINS_PULSES',
            quantity: 490,
            unit: 'g',
            isChecked: false,
          },
        ],
      },
      grocerySummary: { totalItems: 1, checkedItems: 0 },
    });

    vi.spyOn(nutriApi, 'getWeeklyReports').mockResolvedValue({
      items: [
        {
          id: 'rep-1',
          weekStartDate: '2026-11-27',
          weekEndDate: '2026-12-03',
          weightStartKg: 64.2,
          weightEndKg: 63.8,
          weightDeltaKg: -0.4,
          avgCalories: 1810,
          avgProteinG: 128,
          calorieAdherencePct: 92,
          workoutsCompleted: 4,
          cardioMinutes: 60,
          avgSteps: 8500,
          habitCompletionPct: 82,
          avgReadinessScore: 78,
          transformationStatus: 'ON_TRACK',
          hasSufficientData: true,
          executiveSummary: 'Strong adherence week across nutrition and strength sessions.',
          highlights: ['4 training sessions completed cleanly.'],
          focusNextWeek: ['Hold daily step baseline above 8,000 steps.'],
          generatedByAi: true,
          createdAt: '2026-12-03T09:00:00Z',
        },
      ],
    });
    vi.spyOn(nutriApi, 'getWeeklyReportDetail').mockResolvedValue({
      report: {
        id: 'rep-1',
        weekStartDate: '2026-11-27',
        weekEndDate: '2026-12-03',
        weightStartKg: 64.2,
        weightEndKg: 63.8,
        weightDeltaKg: -0.4,
        avgCalories: 1810,
        avgProteinG: 128,
        calorieAdherencePct: 92,
        workoutsCompleted: 4,
        cardioMinutes: 60,
        avgSteps: 8500,
        habitCompletionPct: 82,
        avgReadinessScore: 78,
        transformationStatus: 'ON_TRACK',
        hasSufficientData: true,
        executiveSummary: 'Strong adherence week across nutrition and strength sessions.',
        highlights: ['4 training sessions completed cleanly.'],
        focusNextWeek: ['Hold daily step baseline above 8,000 steps.'],
        generatedByAi: true,
        createdAt: '2026-12-03T09:00:00Z',
      },
      units: { weightUnit: 'KG', displayWeightLabel: 'kg', kgToDisplayFactor: 1 },
      factsUsed: {
        weighInCount: 3,
        nutritionDaysLogged: 6,
        workoutsCompleted: 4,
        totalVolumeKg: 14200,
        prsAchieved: [],
        cardioMinutes: 60,
        activityDaysLogged: 7,
      },
      estimates: {
        calorieAdherencePct: 92,
        estimatedWorkoutBurnKcal: 1200,
        estimatedCardioBurnKcal: 420,
        isClinicalDiagnostic: false,
      },
      sections: {
        nutrition: {
          avgCalories: 1810,
          targetCalories: 1900,
          avgProteinG: 128,
          targetProteinG: 130,
          daysLogged: 6,
          calorieAdherencePct: 92,
        },
        training: {
          workoutsCompleted: 4,
          totalVolumeKg: 14200,
          cardioMinutes: 60,
          prsAchieved: [],
        },
        recovery: {
          avgSteps: 8500,
          activityDaysLogged: 7,
          habitCompletionPct: 82,
          avgReadinessScore: 78,
        },
      },
      series: { weights: [], steps: [], calories: [], readiness: [] },
      disclaimer: 'Non-clinical coaching summary.',
    });

    renderWithQc(
      <>
        <MealPlannerPanel enabled />
        <WeeklyReportsPanel enabled />
      </>,
    );

    expect(await screen.findByText('No PEANUTS')).toBeInTheDocument();
    expect(screen.getByText('Vegetable Poha Bowl')).toBeInTheDocument();
    expect(
      await screen.findByText('Strong adherence week across nutrition and strength sessions.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download PDF/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('weekly-report-canvas')).toBeInTheDocument();
  });
});
