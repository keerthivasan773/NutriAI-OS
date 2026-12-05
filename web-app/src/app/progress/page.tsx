'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Award, TrendingUp, Upload } from 'lucide-react';
import {
  ActionButton,
  HonestEmptyState,
  SpecularCard,
  StatusBadge,
} from '@/components/ui/primitives';
import { ActivityCardioPanel } from '@/components/progress/ActivityCardioPanel';
import { HabitsRecoveryPanel } from '@/components/progress/HabitsRecoveryPanel';
import { MeasurementsPanel } from '@/components/progress/MeasurementsPanel';
import { ProgressPhotosPanel } from '@/components/progress/ProgressPhotosPanel';
import { WeightTrendPanel } from '@/components/progress/WeightTrendPanel';
import { WeeklyReportsPanel } from '@/components/progress/WeeklyReportsPanel';
import { WearableImportModal } from '@/components/progress/WearableImportModal';
import { useSession } from '@/hooks/use-session';
import { useUserProfile } from '@/hooks/use-user-profile';
import {
  useDailyActivityQuery,
  useDailyHabitsQuery,
  useDailyRecoveryQuery,
  useMeasurementsQuery,
  usePhase4Mutations,
  useProgressPhotosQuery,
  useWeightTrendQuery,
} from '@/hooks/use-phase4';
import {
  useGoogleFitStatusQuery,
  usePhase6Mutations,
} from '@/hooks/use-phase6';
import { useWorkoutsData } from '@/hooks/use-workouts';
import type { ProgressPhotoAngle } from '@/lib/contracts/api';
import { formatWeightFromKg } from '@/lib/progress-math';
import { useAppStore } from '@/stores/app-store';

type ProgressTab = 'body' | 'photos' | 'activity' | 'recovery' | 'reports';

export default function ProgressPage() {
  const { authenticated } = useSession();
  const selectedDate = useAppStore((s) => s.selectedDate);
  const weightUnit = useAppStore((s) => s.weightUnit);
  const lengthUnit = useAppStore((s) => s.lengthUnit);

  const [activeTab, setActiveTab] = useState<ProgressTab>(() => {
    if (typeof window !== 'undefined') {
      const qTab = new URLSearchParams(window.location.search).get('tab');
      if (
        qTab === 'body' ||
        qTab === 'photos' ||
        qTab === 'activity' ||
        qTab === 'recovery' ||
        qTab === 'reports'
      ) {
        return qTab;
      }
    }
    return 'body';
  });
  const [angleFilter, setAngleFilter] = useState<ProgressPhotoAngle | undefined>(
    undefined,
  );
  const [wearableModalOpen, setWearableModalOpen] = useState(false);

  useUserProfile(authenticated);

  const weightQuery = useWeightTrendQuery('30d', authenticated);
  const measurementsQuery = useMeasurementsQuery(
    authenticated && activeTab === 'body',
  );
  const photosQuery = useProgressPhotosQuery(
    angleFilter,
    authenticated && activeTab === 'photos',
  );
  const activityQuery = useDailyActivityQuery(
    selectedDate,
    authenticated && activeTab === 'activity',
  );
  const habitsQuery = useDailyHabitsQuery(
    selectedDate,
    authenticated && activeTab === 'recovery',
  );
  const recoveryQuery = useDailyRecoveryQuery(
    selectedDate,
    authenticated && activeTab === 'recovery',
  );
  const googleFitStatusQuery = useGoogleFitStatusQuery(
    authenticated && activeTab === 'activity',
  );
  const phase6Mutations = usePhase6Mutations();
  const { prsQuery, historyQuery } = useWorkoutsData(
    selectedDate,
    authenticated,
  );
  const mutations = usePhase4Mutations();

  if (!authenticated) {
    return (
      <HonestEmptyState
        icon={<TrendingUp className="h-5 w-5" />}
        title="Sign in to track Body Transformation Progress"
        description="Track daily weigh-ins with 7-day moving averages, tape measurements, private EXIF-stripped progress photos, deduplicated activity, habits, and recovery check-ins."
        action={
          <Link href="/login">
            <ActionButton>Sign In</ActionButton>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Progress &amp; Analytics</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Body analytics, private photos, activity, habits &amp; recovery · Units:{' '}
            {weightUnit.toUpperCase()} / {lengthUnit.toUpperCase()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => setWearableModalOpen(true)}
          >
            <Upload className="h-4 w-4" />
            Import Wearable Data
          </ActionButton>
          <StatusBadge tone="neutral">
            {historyQuery.data?.meta.total ?? 0} workouts logged
          </StatusBadge>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Progress sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
      >
        {(
          [
            ['body', 'Weight & Body'],
            ['photos', 'Private Photos'],
            ['activity', 'Activity & Cardio'],
            ['recovery', 'Habits & Recovery'],
            ['reports', 'Weekly Reports'],
          ] as Array<[ProgressTab, string]>
        ).map(([tabKey, tabLabel]) => (
          <button
            key={tabKey}
            type="button"
            role="tab"
            aria-selected={activeTab === tabKey}
            onClick={() => setActiveTab(tabKey)}
            className={`min-h-[44px] flex-1 rounded-xl px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
              activeTab === tabKey
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {tabLabel}
          </button>
        ))}
      </div>

      {activeTab === 'body' && (
        <div className="space-y-4">
          <WeightTrendPanel
            data={weightQuery.data}
            isLoading={weightQuery.isLoading}
            isError={weightQuery.isError}
            errorMessage={weightQuery.error?.message}
            weightUnit={weightUnit}
            onRetry={() => weightQuery.refetch()}
            onLogWeight={async (input) => {
              await mutations.logWeight.mutateAsync(input);
            }}
            onDeleteWeight={async (id) => {
              await mutations.deleteWeight.mutateAsync(id);
            }}
            isSubmitting={
              mutations.logWeight.isPending || mutations.deleteWeight.isPending
            }
          />

          <MeasurementsPanel
            data={measurementsQuery.data}
            isLoading={measurementsQuery.isLoading}
            isError={measurementsQuery.isError}
            errorMessage={measurementsQuery.error?.message}
            lengthUnit={lengthUnit}
            onRetry={() => measurementsQuery.refetch()}
            onLogMeasurement={async (input) => {
              await mutations.logMeasurement.mutateAsync(input);
            }}
            onDeleteMeasurement={async (id) => {
              await mutations.deleteMeasurement.mutateAsync(id);
            }}
            isSubmitting={
              mutations.logMeasurement.isPending ||
              mutations.deleteMeasurement.isPending
            }
          />

          <SpecularCard className="space-y-3">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[var(--accent-primary)]" />
              <div>
                <h2 className="text-base font-semibold">Strength Personal Records</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Synced from completed workouts (Estimated 1RM via Epley 1–12 reps)
                </p>
              </div>
            </div>
            {(prsQuery.data?.records.length ?? 0) === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Complete weighted workouts on the Workout tab to populate strength PRs.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {prsQuery.data?.records.slice(0, 6).map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {pr.exerciseName}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {pr.recordType === 'ESTIMATED_1RM'
                          ? 'Estimated 1RM (Epley)'
                          : pr.recordType === 'MAX_VOLUME_SET'
                            ? 'Best Volume Set'
                            : 'Max Weight'}
                      </p>
                    </div>
                    <span className="tabular-nums text-sm font-bold text-[var(--accent-primary)]">
                      {pr.recordType === 'MAX_VOLUME_SET'
                        ? `${Math.round(weightUnit === 'lb' ? pr.value * 2.20462 : pr.value)} ${weightUnit}·reps`
                        : formatWeightFromKg(pr.value, weightUnit)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SpecularCard>
        </div>
      )}

      {activeTab === 'photos' && (
        <ProgressPhotosPanel
          items={photosQuery.data?.items ?? []}
          angleFilter={angleFilter}
          onChangeAngleFilter={setAngleFilter}
          isLoading={photosQuery.isLoading}
          isError={photosQuery.isError}
          errorMessage={photosQuery.error?.message}
          onRetry={() => photosQuery.refetch()}
          onUploadPhoto={async (input) => {
            await mutations.uploadPhoto.mutateAsync(input);
          }}
          onDeletePhoto={async (id) => {
            await mutations.deletePhoto.mutateAsync(id);
          }}
          isUploading={
            mutations.uploadPhoto.isPending || mutations.deletePhoto.isPending
          }
        />
      )}

      {activeTab === 'activity' && (
        <ActivityCardioPanel
          selectedDate={selectedDate}
          data={activityQuery.data}
          isLoading={activityQuery.isLoading}
          isError={activityQuery.isError}
          errorMessage={activityQuery.error?.message}
          lengthUnit={lengthUnit}
          onRetry={() => activityQuery.refetch()}
          onSaveSteps={async (input) => {
            await mutations.upsertDailyActivity.mutateAsync(input);
          }}
          onLogCardio={async (input) => {
            await mutations.logCardio.mutateAsync(input);
          }}
          onDeleteCardio={async (id) => {
            await mutations.deleteCardio.mutateAsync(id);
          }}
          isSubmitting={
            mutations.upsertDailyActivity.isPending ||
            mutations.logCardio.isPending ||
            mutations.deleteCardio.isPending
          }
          googleFitStatus={googleFitStatusQuery.data}
          onSyncGoogleFit={() => phase6Mutations.syncGoogleFitSteps.mutateAsync({})}
          isSyncingGoogleFit={phase6Mutations.syncGoogleFitSteps.isPending}
        />
      )}

      {activeTab === 'recovery' && (
        <HabitsRecoveryPanel
          selectedDate={selectedDate}
          habitsData={habitsQuery.data}
          isLoadingHabits={habitsQuery.isLoading}
          isErrorHabits={habitsQuery.isError}
          habitsErrorMessage={habitsQuery.error?.message}
          onRetryHabits={() => habitsQuery.refetch()}
          onToggleHabit={async (input) => {
            await mutations.toggleHabit.mutateAsync(input);
          }}
          recoveryData={recoveryQuery.data}
          isLoadingRecovery={recoveryQuery.isLoading}
          isErrorRecovery={recoveryQuery.isError}
          recoveryErrorMessage={recoveryQuery.error?.message}
          onRetryRecovery={() => recoveryQuery.refetch()}
          onSaveRecovery={(input) => mutations.upsertRecovery.mutateAsync(input)}
          onReportInjury={(input) => mutations.reportInjury.mutateAsync(input)}
          isSubmitting={
            mutations.toggleHabit.isPending ||
            mutations.upsertRecovery.isPending ||
            mutations.reportInjury.isPending
          }
        />
      )}

      {activeTab === 'reports' && (
        <WeeklyReportsPanel enabled={activeTab === 'reports'} />
      )}

      <WearableImportModal
        open={wearableModalOpen}
        onClose={() => setWearableModalOpen(false)}
      />
    </div>
  );
}
