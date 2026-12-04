'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Droplets,
  Dumbbell,
  Flame,
  Plus,
  Scale,
  Sparkles,
  Target,
  Utensils,
  X,
} from 'lucide-react';
import { nutriApi } from '@/lib/api/client';
import type { DailyNutritionResponse } from '@/lib/contracts/api';
import {
  extractMilestones,
  formatGoalTypeLabel,
  formatWeeklyRate,
  formatWeightValue,
} from '@/lib/metabolic';
import { useSession } from '@/hooks/use-session';
import { useUserProfile } from '@/hooks/use-user-profile';
import {
  useDailyActivityQuery,
  useDailyHabitsQuery,
  useDailyRecoveryQuery,
  useWeightTrendQuery,
} from '@/hooks/use-phase4';
import { useTransformationSummary } from '@/hooks/use-phase5';
import { useAppStore } from '@/stores/app-store';
import {
  ActionButton,
  CardSkeleton,
  ErrorBanner,
  HonestEmptyState,
  MetricProgressBar,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { AnimatedCount } from '@/components/ui/motion-primitives';

export default function HomeDashboardPage() {
  const { authenticated, user, isLoading: sessionLoading } = useSession();
  const selectedDate = useAppStore((s) => s.selectedDate);
  const weightUnit = useAppStore((s) => s.weightUnit);
  const queryClient = useQueryClient();

  const [dismissedOnboardingBanner, setDismissedOnboardingBanner] =
    useState(false);

  const profileQuery = useUserProfile(authenticated);

  const nutritionQuery = useQuery({
    queryKey: ['nutrition', 'daily', selectedDate],
    queryFn: () => nutriApi.getDailyNutrition(selectedDate),
    enabled: authenticated,
  });

  const workoutQuery = useQuery({
    queryKey: ['workouts', 'daily', selectedDate],
    queryFn: () => nutriApi.getDailyWorkout(selectedDate),
    enabled: authenticated,
  });

  const aiStatusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: () => nutriApi.getAiStatus(),
    enabled: authenticated,
  });

  const weightQuery = useWeightTrendQuery('30d', authenticated);
  const activityQuery = useDailyActivityQuery(selectedDate, authenticated);
  const habitsQuery = useDailyHabitsQuery(selectedDate, authenticated);
  const recoveryQuery = useDailyRecoveryQuery(selectedDate, authenticated);
  const transformationQuery = useTransformationSummary(authenticated);

  const waterMutation = useMutation({
    mutationFn: (amountMl: number) => nutriApi.logWater(amountMl),
    onMutate: async (amountMl: number) => {
      const queryKey = ['nutrition', 'daily', selectedDate] as const;
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<DailyNutritionResponse>(queryKey);
      if (previous) {
        queryClient.setQueryData<DailyNutritionResponse>(queryKey, {
          ...previous,
          waterLogs: [
            ...previous.waterLogs,
            {
              amount: amountMl,
              unit: 'ml',
              timestamp: new Date().toISOString(),
            },
          ],
        });
      }
      return { previous };
    },
    onError: (_err, _amountMl, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          ['nutrition', 'daily', selectedDate],
          context.previous,
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['nutrition', 'daily', selectedDate],
      });
    },
  });

  if (sessionLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="space-y-5">
        <SpecularCard className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info">Mobile PWA · Phase 1</StatusBadge>
            <StatusBadge tone="neutral">HttpOnly BFF</StatusBadge>
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Your Body. Your Goals. Your AI Coach.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              NutriAI OS connects your daily nutrition, workouts, body metrics, and recovery into one adaptive transformation system. Sign in to load your live data from the NutriAI backend.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/login">
              <ActionButton>Sign In</ActionButton>
            </Link>
            <Link href="/register">
              <ActionButton variant="secondary">Create Account</ActionButton>
            </Link>
          </div>
        </SpecularCard>

        <div className="grid gap-4 sm:grid-cols-2">
          <HonestEmptyState
            icon={<Utensils className="h-5 w-5" />}
            title="Live Nutrition & Water Tracking"
            description="Wired to /api/v1/nutrition/daily, /meals, and /water with idempotent logging and ml-to-L conversion."
          />
          <HonestEmptyState
            icon={<Dumbbell className="h-5 w-5" />}
            title="Workouts & AI Coach"
            description="Connected to /api/v1/workouts and server-side /api/v1/ai/workout/coach without exposing provider keys."
          />
        </div>
      </div>
    );
  }

  const nutrition = nutritionQuery.data;
  const totalWaterMl =
    nutrition?.waterLogs.reduce((acc, w) => acc + w.amount, 0) ?? 0;
  const waterGoalMl = nutrition?.goals.water ?? 2500;
  const totalWaterLiters = totalWaterMl / 1000;
  const waterGoalLiters = waterGoalMl / 1000;

  const consumedCalories = nutrition?.summary.totalCalories ?? 0;
  const calorieGoal = nutrition?.goals.calories ?? 2000;
  const remainingCalories = Math.max(0, calorieGoal - consumedCalories);

  const profile = profileQuery.data?.profile ?? null;
  const activeGoal = profileQuery.data?.activeGoal ?? null;
  const onboardingCompletedAt =
    profile?.onboardingCompletedAt ?? user?.onboardingCompletedAt ?? null;
  const showOnboardingCta =
    !profileQuery.isLoading &&
    !profileQuery.isError &&
    onboardingCompletedAt === null &&
    !dismissedOnboardingBanner;

  const milestones = extractMilestones(activeGoal);
  const nextMilestone = milestones[0] ?? null;

  return (
    <div className="motion-stagger space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Daily Transformation Dashboard · {selectedDate}
          </p>
          <h1 className="truncate text-2xl font-bold tracking-tight">
            Welcome back, {user?.name ?? 'Athlete'}
          </h1>
        </div>
        <StatusBadge tone={aiStatusQuery.data?.isConfigured ? 'success' : 'neutral'}>
          {aiStatusQuery.data
            ? `AI: ${aiStatusQuery.data.provider}`
            : 'AI Status Checking'}
        </StatusBadge>
      </div>

      {/* Onboarding CTA Banner when assessment is incomplete */}
      {showOnboardingCta && (
        <SpecularCard className="border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/8">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <StatusBadge tone="info">Action Required · &lt;3 min</StatusBadge>
              <h2 className="text-lg font-bold tracking-tight">
                Complete Your Body Assessment
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Set your measured biometrics, equipment, dietary preferences, and transformation goal to unlock personalized calorie, macro, hydration, and milestone targets.
              </p>
              <div className="pt-1">
                <Link href="/onboarding">
                  <ActionButton>
                    Start Body Assessment
                    <ArrowRight className="h-4 w-4" />
                  </ActionButton>
                </Link>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedOnboardingBanner(true)}
              aria-label="Dismiss onboarding reminder for this session"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </SpecularCard>
      )}

      {/* Active Transformation Goal & Milestone Summary */}
      {onboardingCompletedAt && activeGoal && (
        <SpecularCard className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Transformation Goal</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="success">
                {formatGoalTypeLabel(activeGoal.goalType)}
              </StatusBadge>
              <Link
                href="/settings"
                className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Adjust
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Target Pace</p>
              <p className="tabular-nums mt-1 text-base font-bold">
                {formatWeeklyRate(activeGoal.targetRateKgPerWeek, weightUnit)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Current / Target</p>
              <p className="tabular-nums mt-1 text-sm font-bold">
                {profile?.currentWeightKg != null
                  ? formatWeightValue(profile.currentWeightKg, weightUnit)
                  : '--'}{' '}
                &rarr;{' '}
                {profile?.targetWeightKg != null
                  ? formatWeightValue(profile.targetWeightKg, weightUnit)
                  : '--'}
              </p>
            </div>
            <div className="col-span-2 rounded-xl bg-[var(--bg-elevated)] p-3 sm:col-span-1">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs text-[var(--text-secondary)]">
                  {nextMilestone ? `Week ${nextMilestone.week}` : 'Next Milestone'}
                </p>
                <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                  Estimate
                </span>
              </div>
              <p className="tabular-nums mt-1 text-base font-bold">
                {nextMilestone
                  ? formatWeightValue(nextMilestone.projectedWeightKg, weightUnit)
                  : '--'}
              </p>
            </div>
          </div>
        </SpecularCard>
      )}

      {nutritionQuery.isError && (
        <ErrorBanner
          message={nutritionQuery.error.message}
          onRetry={() => nutritionQuery.refetch()}
        />
      )}

      {nutritionQuery.isLoading ? (
        <CardSkeleton lines={4} />
      ) : (
        <SpecularCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Calories &amp; Macros</h2>
            </div>
            <Link
              href="/nutrition"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Open Nutrition
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Calories</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                <AnimatedCount value={consumedCalories} />
              </p>
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                of {calorieGoal.toFixed(0)} kcal · {remainingCalories.toFixed(0)} left
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Protein</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                {(nutrition?.summary.totalProtein ?? 0).toFixed(0)}g
              </p>
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                goal {(nutrition?.goals.protein ?? 150).toFixed(0)}g
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Carbs</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                {(nutrition?.summary.totalCarbs ?? 0).toFixed(0)}g
              </p>
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                goal {(nutrition?.goals.carbohydrates ?? 250).toFixed(0)}g
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Fat</p>
              <p className="tabular-nums mt-1 text-xl font-bold">
                {(nutrition?.summary.totalFat ?? 0).toFixed(0)}g
              </p>
              <p className="tabular-nums text-[11px] text-[var(--text-muted)]">
                goal {(nutrition?.goals.fat ?? 70).toFixed(0)}g
              </p>
            </div>
          </div>

          <MetricProgressBar
            label="Daily Calorie Progress"
            value={consumedCalories}
            max={calorieGoal}
            unit="kcal"
          />
        </SpecularCard>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <SpecularCard className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Dumbbell className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Today&apos;s Workout</h2>
            </div>
            <Link
              href="/workout"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Details
            </Link>
          </div>
          {workoutQuery.isLoading ? (
            <div className="skeleton-shimmer h-12 rounded-xl" />
          ) : workoutQuery.data ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold">{workoutQuery.data.workoutName}</p>
              <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                {workoutQuery.data.exercises.length} exercises ·{' '}
                {workoutQuery.data.duration} mins · {workoutQuery.data.status}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-[var(--text-secondary)]">
                No workout logged today ({selectedDate}).
              </p>
              <Link href="/workout">
                <ActionButton variant="secondary">Open Workout</ActionButton>
              </Link>
            </div>
          )}
        </SpecularCard>

        <SpecularCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Droplets className="h-5 w-5 text-[var(--status-info)]" />
              <h2 className="text-base font-semibold">Hydration</h2>
            </div>
            <span className="tabular-nums text-xs font-semibold text-[var(--text-primary)]">
              {totalWaterLiters.toFixed(2)}L / {waterGoalLiters.toFixed(2)}L ({totalWaterMl} ml)
            </span>
          </div>

          <MetricProgressBar
            label="Water Intake"
            value={totalWaterMl}
            max={waterGoalMl}
            unit="ml"
            colorClass="bg-[var(--status-info)]"
          />

          <div className="flex flex-wrap gap-2 pt-1">
            <ActionButton
              type="button"
              variant="secondary"
              disabled={waterMutation.isPending}
              onClick={() => waterMutation.mutate(250)}
            >
              <Plus className="h-4 w-4" />
              +250ml
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              disabled={waterMutation.isPending}
              onClick={() => waterMutation.mutate(500)}
            >
              <Plus className="h-4 w-4" />
              +500ml
            </ActionButton>
          </div>

          {waterMutation.isError && (
            <p role="alert" className="text-xs text-[var(--status-danger)]">
              {waterMutation.error.message}
            </p>
          )}
        </SpecularCard>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <SpecularCard className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">7-Day Weight Trend</h2>
            </div>
            <Link
              href="/progress"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Log Weight
            </Link>
          </div>
          {weightQuery.isLoading ? (
            <div className="skeleton-shimmer h-12 rounded-xl" />
          ) : weightQuery.isError ? (
            <ErrorBanner
              message={weightQuery.error.message}
              onRetry={() => weightQuery.refetch()}
            />
          ) : (
            <>
              <p className="tabular-nums text-xl font-bold">
                {weightQuery.data?.latestWeightKg != null
                  ? formatWeightValue(weightQuery.data.latestWeightKg, weightUnit)
                  : profile?.currentWeightKg != null
                    ? formatWeightValue(profile.currentWeightKg, weightUnit)
                    : '--'}
              </p>
              <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                {weightQuery.data?.hasSufficientTrendData &&
                weightQuery.data.rolling7dAvgKg != null
                  ? `7d avg: ${formatWeightValue(weightQuery.data.rolling7dAvgKg, weightUnit)} · Rate: ${formatWeeklyRate(weightQuery.data.weeklyRateKg ?? 0, weightUnit)}`
                  : 'Log at least 2 daily weigh-ins to view 7-day trend velocity.'}
              </p>
            </>
          )}
        </SpecularCard>

        <SpecularCard className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Activity, Sleep &amp; Habits</h2>
            </div>
            <Link
              href="/progress"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Details
            </Link>
          </div>
          {activityQuery.isLoading || habitsQuery.isLoading ? (
            <div className="skeleton-shimmer h-12 rounded-xl" />
          ) : activityQuery.isError || habitsQuery.isError || recoveryQuery.isError ? (
            <ErrorBanner
              message={
                activityQuery.error?.message ??
                habitsQuery.error?.message ??
                recoveryQuery.error?.message ??
                'Unable to load daily lifestyle signals'
              }
              onRetry={() => {
                void activityQuery.refetch();
                void habitsQuery.refetch();
                void recoveryQuery.refetch();
              }}
            />
          ) : (
            <div className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <p className="tabular-nums text-sm font-bold text-[var(--text-primary)]">
                {(activityQuery.data?.summary.steps ?? 0).toLocaleString()} steps ·{' '}
                {habitsQuery.data
                  ? `${habitsQuery.data.completedCount}/${habitsQuery.data.totalCount} habits`
                  : '--'}
              </p>
              <p className="tabular-nums">
                {recoveryQuery.data?.log
                  ? `Readiness ${recoveryQuery.data.log.readinessScore}/100 · ${recoveryQuery.data.log.sleepHours}h sleep`
                  : profile?.sleepTargetHours != null
                    ? `Sleep target: ${profile.sleepTargetHours}h (${profile.bedTime ?? '--'}–${profile.wakeTime ?? '--'})`
                    : 'Log daily check-in on Progress → Habits & Recovery.'}
              </p>
              {recoveryQuery.data?.log?.requiresMedicalAttention && (
                <p className="font-semibold text-[var(--status-danger)]">
                  Active pain caution reported — consult Progress &rarr; Recovery guidance before training.
                </p>
              )}
            </div>
          )}
        </SpecularCard>

        <SpecularCard className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--accent-primary)]" />
              <h2 className="text-base font-semibold">Transformation Engine</h2>
            </div>
            {transformationQuery.data && (
              <StatusBadge
                tone={
                  transformationQuery.data.liveStatus === 'ON_TRACK'
                    ? 'success'
                    : transformationQuery.data.liveStatus === 'INSUFFICIENT_DATA'
                      ? 'neutral'
                      : 'warning'
                }
              >
                {transformationQuery.data.liveStatus.replace(/_/g, ' ')}
              </StatusBadge>
            )}
          </div>

          {transformationQuery.isLoading ? (
            <div className="skeleton-shimmer h-12 rounded-xl" />
          ) : transformationQuery.isError ? (
            <ErrorBanner
              message={transformationQuery.error.message}
              onRetry={() => transformationQuery.refetch()}
            />
          ) : transformationQuery.data ? (
            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p>{transformationQuery.data.rationale}</p>
              {transformationQuery.data.hasPendingAdjustment &&
                transformationQuery.data.latestAssessment && (
                  <p className="tabular-nums font-semibold text-[var(--accent-primary)]">
                    Pending Review:{' '}
                    {transformationQuery.data.latestAssessment.recommendedCalorieDelta > 0
                      ? '+'
                      : ''}
                    {transformationQuery.data.latestAssessment.recommendedCalorieDelta} kcal/day
                  </p>
                )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Link href="/coach">
                  <ActionButton variant="secondary">Open AI Coach</ActionButton>
                </Link>
                <Link href="/progress">
                  <ActionButton variant="ghost">Weekly Reports</ActionButton>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p>Open the AI Coach to evaluate transformation progress and chat with context citations.</p>
              <Link href="/coach">
                <ActionButton variant="secondary">Open AI Coach</ActionButton>
              </Link>
            </div>
          )}
        </SpecularCard>
      </div>
    </div>
  );
}
