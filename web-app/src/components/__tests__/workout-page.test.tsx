import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WorkoutPage from '@/app/workout/page';
import { nutriApi } from '@/lib/api/client';
import { clearActiveWorkoutDraft } from '@/lib/workout-draft-db';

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
        trainingEnvironment: 'HOME',
        experienceLevel: 'BEGINNER',
        availableEquipment: ['DUMBBELLS'],
      },
    },
  }),
}));

vi.mock('@/lib/api/client', () => ({
  nutriApi: {
    getDailyWorkout: vi.fn(),
    getWorkoutHistory: vi.fn(),
    getCurrentWorkoutPlan: vi.fn(),
    getPersonalRecords: vi.fn(),
    getOverloadSuggestions: vi.fn(),
    startWorkoutSession: vi.fn(),
    updateWorkoutSession: vi.fn(),
    completeWorkoutSession: vi.fn(),
    generateWorkoutPlan: vi.fn(),
    searchExerciseCatalog: vi.fn(),
    createCustomExercise: vi.fn(),
    deleteCustomExercise: vi.fn(),
    deleteWorkoutSession: vi.fn(),
    getExerciseHistory: vi.fn(),
    activateWorkoutPlan: vi.fn(),
    logWorkout: vi.fn(),
  },
}));

function renderWorkout() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <WorkoutPage />
    </QueryClientProvider>,
  );
}

describe('WorkoutPage Phase 3 Engine', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await clearActiveWorkoutDraft();
    vi.mocked(nutriApi.getDailyWorkout).mockResolvedValue(null);
    vi.mocked(nutriApi.getWorkoutHistory).mockResolvedValue({
      data: [
        {
          id: 'sess-old',
          workoutId: 'sess-old',
          workoutName: 'Full Body A',
          date: '2026-12-01',
          duration: 45,
          caloriesBurned: 310,
          isCalorieEstimate: true,
          status: 'COMPLETED',
          completedAt: '2026-12-01T10:00:00Z',
          exercises: [],
        },
      ],
      meta: { limit: 15, offset: 0, total: 1 },
    });
    vi.mocked(nutriApi.getCurrentWorkoutPlan).mockResolvedValue({
      activePlan: null,
      suggestedNextDayId: null,
      savedPlans: [],
    });
    vi.mocked(nutriApi.getPersonalRecords).mockResolvedValue({
      records: [
        {
          id: 'pr-1',
          exerciseId: 'ex-1',
          exerciseName: 'Incline Dumbbell Press',
          recordType: 'ESTIMATED_1RM',
          value: 75,
          unit: 'kg',
          achievedDate: '2026-12-01T10:00:00Z',
        },
      ],
    });
    vi.mocked(nutriApi.getOverloadSuggestions).mockResolvedValue({
      completedSessionsCount: 1,
      hasSufficientData: false,
      suggestions: [
        {
          exerciseName: 'Incline Dumbbell Press',
          catalogItemId: null,
          action: 'INSUFFICIENT_HISTORY',
          confidence: 'LOW',
          sessionsAnalyzed: 1,
          currentTopWeightKg: 60,
          suggestedWeightKg: null,
          targetRepMin: 8,
          targetRepMax: 12,
          suggestedTargetReps: null,
          reason:
            'Complete at least 2 sessions of Incline Dumbbell Press to unlock progressive overload targets (1/2 logged).',
          evidence: [],
        },
      ],
    });
  });

  it('displays honest <2 sessions overload notice, estimated calories label, and Epley PR label', async () => {
    renderWorkout();

    expect(
      await screen.findByText(/No overload delta projected yet \(1\/2 sessions\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Estimated 1RM \(Epley\)/i)).toBeInTheDocument();
    expect(screen.getByText(/~310 est\. kcal/i)).toBeInTheDocument();
  });

  it('starts a live IN_PROGRESS session, completes a set to start the non-blocking Rest Timer, and finishes', async () => {
    vi.mocked(nutriApi.startWorkoutSession).mockResolvedValue({
      id: 'sess-live',
      workoutId: 'sess-live',
      workoutName: 'Custom Workout',
      date: '2026-12-02',
      duration: 1,
      caloriesBurned: 0,
      status: 'IN_PROGRESS',
      exercises: [
        {
          id: 'ex-live-1',
          name: 'Incline Dumbbell Press',
          muscleGroup: 'Chest',
          equipment: 'DUMBBELLS',
          movementPattern: 'PUSH',
          restSeconds: 90,
          sets: [
            {
              id: 'set-1',
              setNumber: 1,
              reps: 10,
              weight: 20,
              rpe: 7.5,
              isCompleted: false,
            },
          ],
        },
      ],
    });
    vi.mocked(nutriApi.updateWorkoutSession).mockResolvedValue({
      id: 'sess-live',
      workoutId: 'sess-live',
      workoutName: 'Custom Workout',
      date: '2026-12-02',
      duration: 1,
      caloriesBurned: 0,
      status: 'IN_PROGRESS',
      exercises: [],
    });
    vi.mocked(nutriApi.completeWorkoutSession).mockResolvedValue({
      id: 'sess-live',
      workoutId: 'sess-live',
      workoutName: 'Custom Workout',
      date: '2026-12-02',
      duration: 20,
      caloriesBurned: 150,
      isCalorieEstimate: true,
      status: 'COMPLETED',
      exercises: [],
      newlyUnlockedPrs: [],
    });

    renderWorkout();

    const customBtn = await screen.findByRole('button', {
      name: /Quick Custom/i,
    });
    fireEvent.click(customBtn);

    const completeSetBtn = await screen.findByRole('button', {
      name: /Complete Incline Dumbbell Press set 1/i,
    });
    fireEvent.click(completeSetBtn);

    expect(
      await screen.findByTestId('rest-timer-countdown'),
    ).toBeInTheDocument();

    const finishBtn = screen.getByRole('button', {
      name: /Finish & Complete Session/i,
    });
    fireEvent.click(finishBtn);

    await waitFor(() => {
      expect(nutriApi.completeWorkoutSession).toHaveBeenCalledWith(
        'sess-live',
        expect.objectContaining({ durationMinutes: expect.any(Number) }),
        expect.any(String),
      );
    });
  });

  it('allows changing the workout date via Previous/Next/date input and renders logged workout summary for that date', async () => {
    vi.mocked(nutriApi.getDailyWorkout).mockImplementation(async (date) => {
      if (date === '2026-12-01') {
        return {
          id: 'sess-dec1',
          workoutId: 'sess-dec1',
          workoutName: 'Pull Day Session',
          date: '2026-12-01',
          duration: 50,
          caloriesBurned: 340,
          isCalorieEstimate: true,
          status: 'COMPLETED',
          completedAt: '2026-12-01T11:00:00Z',
          exercises: [],
        };
      }
      return null;
    });

    renderWorkout();

    const dateInput = await screen.findByLabelText('Select workout date');
    fireEvent.change(dateInput, { target: { value: '2026-12-01' } });

    await waitFor(() => {
      expect(nutriApi.getDailyWorkout).toHaveBeenCalledWith('2026-12-01');
    });
    expect(await screen.findByText(/Logged on 2026-12-01/i)).toBeInTheDocument();
    expect(screen.getByText('Pull Day Session')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
    await waitFor(() => {
      expect(nutriApi.getDailyWorkout).toHaveBeenCalledWith('2026-12-02');
    });
  });
});
