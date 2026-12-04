import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
}));

import { nutriApi } from '@/lib/api/client';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { WeeklyReportsPanel } from '@/components/progress/WeeklyReportsPanel';
import { AccountPrivacyPanel } from '@/components/settings/AccountPrivacyPanel';
import {
  AnimatedCount,
  RadialProgressRing,
  SparklineTrend,
} from '@/components/ui/motion-primitives';

function renderWithQc(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Phase 8 In-App Reports, Google Auth & Motion Primitives', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockReplace.mockReset();
  });

  it('renders Google sign-in button and shows honest setup feedback when unconfigured', async () => {
    vi.spyOn(nutriApi, 'getGoogleAuthStatus').mockResolvedValue({
      configured: false,
      provider: 'google',
      message: 'Google OAuth credentials are not configured yet on this server.',
    });

    renderWithQc(<GoogleAuthButton mode="login" />);

    const btn = await screen.findByRole('button', { name: /Continue with Google/i });
    await waitFor(() => expect(btn).not.toBeDisabled());
    fireEvent.click(btn);
    expect(
      await screen.findByText(/Google OAuth is not configured on this server yet/i),
    ).toBeInTheDocument();
  });

  it('renders Weekly Coaching Reports interactively in-app with zero PDF download CTA', async () => {
    vi.spyOn(nutriApi, 'getWeeklyReports').mockResolvedValue({
      items: [
        {
          id: 'rep-1',
          weekStartDate: '2026-11-28',
          weekEndDate: '2026-12-04',
          weightStartKg: 79.4,
          weightEndKg: 78.9,
          weightDeltaKg: -0.5,
          avgCalories: 2120,
          avgProteinG: 162.5,
          calorieAdherencePct: 96,
          workoutsCompleted: 4,
          cardioMinutes: 75,
          avgSteps: 8940,
          habitCompletionPct: 86,
          avgReadinessScore: 81,
          transformationStatus: 'ON_TRACK',
          hasSufficientData: true,
          executiveSummary: 'Strong 7-day execution across nutrition and resistance volume.',
          highlights: ['Completed 4 structured resistance workouts.'],
          focusNextWeek: ['Hold morning weight log streak cleanly.'],
          generatedByAi: true,
          createdAt: '2026-12-04T03:00:00Z',
        },
      ],
    });

    vi.spyOn(nutriApi, 'getWeeklyReportDetail').mockResolvedValue({
      report: {
        id: 'rep-1',
        weekStartDate: '2026-11-28',
        weekEndDate: '2026-12-04',
        weightStartKg: 79.4,
        weightEndKg: 78.9,
        weightDeltaKg: -0.5,
        avgCalories: 2120,
        avgProteinG: 162.5,
        calorieAdherencePct: 96,
        workoutsCompleted: 4,
        cardioMinutes: 75,
        avgSteps: 8940,
        habitCompletionPct: 86,
        avgReadinessScore: 81,
        transformationStatus: 'ON_TRACK',
        hasSufficientData: true,
        executiveSummary: 'Strong 7-day execution across nutrition and resistance volume.',
        highlights: ['Completed 4 structured resistance workouts.'],
        focusNextWeek: ['Hold morning weight log streak cleanly.'],
        generatedByAi: true,
        createdAt: '2026-12-04T03:00:00Z',
      },
      units: { weightUnit: 'KG', displayWeightLabel: 'kg', kgToDisplayFactor: 1 },
      factsUsed: {
        weighInCount: 5,
        nutritionDaysLogged: 6,
        workoutsCompleted: 4,
        totalVolumeKg: 18450,
        prsAchieved: ['Bench Press (ESTIMATED_1RM: 102.5 kg)'],
        cardioMinutes: 75,
        activityDaysLogged: 7,
      },
      estimates: {
        calorieAdherencePct: 96,
        estimatedWorkoutBurnKcal: 1420,
        estimatedCardioBurnKcal: 540,
        isClinicalDiagnostic: false,
      },
      sections: {
        nutrition: {
          avgCalories: 2120,
          targetCalories: 2200,
          avgProteinG: 162.5,
          targetProteinG: 165,
          daysLogged: 6,
          calorieAdherencePct: 96,
        },
        training: {
          workoutsCompleted: 4,
          totalVolumeKg: 18450,
          cardioMinutes: 75,
          prsAchieved: ['Bench Press (ESTIMATED_1RM: 102.5 kg)'],
        },
        recovery: {
          avgSteps: 8940,
          activityDaysLogged: 7,
          habitCompletionPct: 86,
          avgReadinessScore: 81,
        },
      },
      series: {
        weights: [
          { date: '2026-12-01', weightKg: 79.4 },
          { date: '2026-12-04', weightKg: 78.9 },
        ],
        steps: [
          { date: '2026-12-01', steps: 8500, activeMinutes: 45 },
          { date: '2026-12-04', steps: 9400, activeMinutes: 55 },
        ],
        calories: [],
        readiness: [],
      },
      disclaimer: 'Non-clinical coaching summary separating measured logs from estimates.',
    });

    renderWithQc(<WeeklyReportsPanel enabled />);

    expect(
      await screen.findByText('Strong 7-day execution across nutrition and resistance volume.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Bench Press (ESTIMATED_1RM: 102.5 kg)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Measured Logs')).toBeInTheDocument();
    expect(screen.getByText('Includes Estimates')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download PDF/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print View/i })).toBeInTheDocument();
  });

  it('adapts AccountPrivacyPanel deletion confirmation for passwordless Google accounts', async () => {
    vi.spyOn(nutriApi, 'getSession').mockResolvedValue({
      authenticated: true,
      user: {
        id: 'u-google',
        email: 'google@example.com',
        name: 'Google User',
        role: 'USER',
        planTier: 'FREE',
        authProvider: 'GOOGLE',
        hasPassword: false,
        onboardingCompletedAt: null,
      },
    });
    const delSpy = vi
      .spyOn(nutriApi, 'deleteMyAccount')
      .mockResolvedValue({ deleted: true, deletedAt: '2026-12-04T03:00:00Z' });
    vi.spyOn(nutriApi, 'logout').mockResolvedValue({ authenticated: false });

    renderWithQc(<AccountPrivacyPanel authenticated userRole="USER" hasPassword={false} />);

    fireEvent.click(screen.getByRole('button', { name: /Delete My Account/i }));
    const input = screen.getByPlaceholderText('DELETE');
    fireEvent.change(input, { target: { value: 'DELETE' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Permanent Deletion/i }));

    await waitFor(() => expect(delSpy).toHaveBeenCalledWith({ confirmText: 'DELETE' }));
  });

  it('settles motion primitives cleanly when prefers-reduced-motion is enabled', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(
      <div>
        <AnimatedCount value={2120} suffix=" kcal" />
        <RadialProgressRing value={88} label="Adherence" centerValue="88%" />
        <SparklineTrend points={[79.4, 79.1, 78.9]} ariaLabel="Weight trend" />
      </div>,
    );

    expect(screen.getByText('2120 kcal')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Adherence' })).toHaveAttribute(
      'aria-valuenow',
      '88',
    );
    expect(screen.getByRole('img', { name: 'Weight trend' })).toBeInTheDocument();
  });
});
